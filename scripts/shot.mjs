/**
 * Full-page screenshots over the Chrome DevTools Protocol.
 *
 * Zero dependencies: Node 22+ ships a global WebSocket, which is all a CDP
 * client actually needs. Deliberately NOT chrome's `--screenshot` flag — that
 * captures a fixed viewport before the page has settled, which on this site
 * means the loading skeleton and an unrendered map.
 *
 * How it avoids capturing a half-built page:
 *   1. waits for a DATA-BEARING selector ([data-stay-loaded] / [data-listing-id]),
 *      never a CSS class the skeleton also uses;
 *   2. resizes the viewport to the full document height, so every
 *      `loading="lazy"` image and every Leaflet tile is inside the viewport and
 *      actually fetches;
 *   3. waits for `document.images` to all report complete.
 *
 * Usage: node scripts/shot.mjs <url> <out.png> [width] [height] [mobile]
 * Env: CLIP="y,h;y,h" DPR=2 CLICK=<selector> SCROLL=<y> NOEXPAND=1 EVAL=<expr> VERBOSE=1
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";

const [url, out, width = "1440", height = "900", mobile = "false"] = process.argv.slice(2);

/* A fixed port meant a run that failed to clean up left a browser holding it,
   and the next run then attached to that stale browser and hung waiting for a
   page that was never navigated. One port per run, so runs cannot collide. */
const PORT = 9300 + (process.pid % 600);

const CHROME_CANDIDATES = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];

const browserPath = CHROME_CANDIDATES.find((path) => existsSync(path));
if (!browserPath) throw new Error("No Chrome or Edge binary found in the usual locations.");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const chrome = spawn(browserPath, [
  "--headless=new",
  `--remote-debugging-port=${PORT}`,
  "--hide-scrollbars",
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-gpu",
  `--user-data-dir=${process.env.TEMP || "/tmp"}/roben-shot-${Date.now()}`,
  "about:blank",
]);
chrome.stderr.on("data", () => {}); // chrome is chatty on stderr; ignore it

/** The debugging port takes a moment to open. */
async function targets() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await response.json();
      const page = list.find((target) => target.type === "page");
      if (page) return page;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error("Chrome's debugging port never opened.");
}

/* VERBOSE=1 prints where the run is. Worth keeping: when a capture hangs, the
   only question that matters is which await it hung on. */
const startedAt = Date.now();
const step = (label) => {
  if (process.env.VERBOSE) console.error(`[shot] ${label} +${Date.now() - startedAt}ms`);
};

step("launching");
const page = await targets();
step("target found");
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

let nextId = 0;
const pending = new Map();
socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  const resolver = pending.get(message.id);
  if (!resolver) return;
  pending.delete(message.id);
  message.error ? resolver.reject(new Error(message.error.message)) : resolver.resolve(message.result);
});

function send(method, params = {}) {
  const id = (nextId += 1);
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;

const isMobile = mobile === "true";

/* DPR 1 by default. A full-page mobile capture is already ~7000 CSS px tall;
   at DPR 2 that is a 14000px surface, which Chrome takes minutes to compose
   and which adds nothing to a layout review. Set DPR=2 for a short clip. */
const dpr = Number(process.env.DPR) || 1;
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: Number(width),
  height: Number(height),
  deviceScaleFactor: dpr,
  mobile: isMobile,
});

step("navigating");
await send("Page.navigate", { url });

/* Wait for real data, not for a class the skeleton shares. */
const marker = url.includes("stay.html") ? "[data-stay-loaded]" : "[data-listing-id]";
let ready = false;
for (let attempt = 0; attempt < 120 && !ready; attempt += 1) {
  ready = await evaluate(`!!document.querySelector('${marker}')`).catch(() => false);
  if (!ready) await sleep(500);
}
step("data ready");
if (!ready) throw new Error(`Timed out waiting for ${marker} — the page never received its data.`);

/* Optional CLICK=<selector> — open a modal or expand a section before
   capturing, so overlays can be reviewed as images too. */
if (process.env.CLICK) {
  await evaluate(`document.querySelector(${JSON.stringify(process.env.CLICK)}).click()`);
  await sleep(600);
}

/* Grow the viewport to the whole document so lazy images and map tiles load.
   Skipped for NOEXPAND=1: a modal is `position: fixed`, so in a 5000px-tall
   viewport it centres itself 2500px down the capture instead of on screen. */
const fullHeight = await evaluate("document.documentElement.scrollHeight");
if (!process.env.NOEXPAND) {
  await send("Emulation.setDeviceMetricsOverride", {
    width: Number(width),
    height: Math.min(fullHeight + 40, 30000),
    deviceScaleFactor: dpr,
    mobile: isMobile,
  });
}

await evaluate("window.scrollTo(0, document.body.scrollHeight)");
await sleep(1200);
await evaluate(`window.scrollTo(0, ${Number(process.env.SCROLL) || 0})`);
/* Bounded, because an image that is `display:none` AND `loading="lazy"` never
   loads and never errors — it just stays incomplete. The mobile layout hides
   four of the five mosaic photos exactly that way, so an unbounded
   `Promise.all` over document.images waits forever at 375px wide. */
await evaluate(
  "Promise.race([" +
    "Promise.all([...document.images].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; })))," +
    "new Promise(r => setTimeout(r, 8000))" +
    "]).then(() => 1)",
);
await sleep(2500); // Leaflet tile fetches settle after the images promise resolves

/* Optional EVAL=<expression> — print a value from inside the captured page.
   The page under the camera is the one worth interrogating: a devtools pane
   resized after load does not always reproduce a cold load at that width, and
   that difference hid a real markup bug for two rounds of screenshots. */
if (process.env.EVAL) console.error("[shot] eval:", JSON.stringify(await evaluate(process.env.EVAL)));

/* Optional CLIP=<y>,<height>[;<y>,<height>…] — capture bands of the page for
   reviewing one section's detail. Several bands per run, because launching
   Chrome and settling the page costs far more than the capture itself, and
   reviewing a long page means several bands. */
step("capturing");
const bands = process.env.CLIP ? process.env.CLIP.split(";").map((band) => band.split(",").map(Number)) : [null];
mkdirSync(dirname(out), { recursive: true });

for (const [index, band] of bands.entries()) {
  /* Optional PRE_BAND=<expression> — run before each band, with `__band` set
     to its index. One Chrome launch can then capture several states of the
     same page (five themes, say) instead of paying startup five times. */
  if (process.env.PRE_BAND) {
    await evaluate(`(function(__band){ ${process.env.PRE_BAND} })(${index})`);
    await sleep(500);
  }

  const frame = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    ...(band ? { clip: { x: 0, y: band[0], width: Number(width), height: band[1], scale: 1 } } : {}),
  });
  const file = bands.length > 1 ? out.replace(/\.png$/, `-${index + 1}.png`) : out;
  writeFileSync(file, Buffer.from(frame.data, "base64"));
  console.log(`${file} — ${width}x${band ? band[1] : fullHeight}`);
}
step("captured");

socket.close();

/* `chrome.kill()` only signals the launcher process; Chrome's renderer and
   GPU children survive it on Windows and keep the debugging port bound.
   Kill the whole tree. */
try {
  await send("Browser.close");
} catch {
  /* the browser may already be gone */
}
spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
process.exit(0);
