/**
 * Static dev server for the Roben storefront.
 *
 * Zero dependencies on purpose: the site is plain HTML/CSS/ES modules with no
 * build step, so `npm run dev` should not need `npm install` to have happened.
 *
 * Port 3002 — 3000 and 3001 belong to other projects on this machine. The
 * server is started by the user in their own terminal; nothing in this repo
 * should start or restart it.
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, join, normalize, resolve } from "node:path";

const ROOT = resolve(fileURLToPath(new URL("../public/", import.meta.url)));
const PORT = Number(process.env.PORT) || 3002;
const HOST = process.env.HOST || "127.0.0.1";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

async function resolveFile(pathname) {
  const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(ROOT, clean);
  if (!filePath.startsWith(ROOT)) return null;
  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = join(filePath, "index.html");
  } catch {
    // Allow extensionless routes: /stay -> /stay.html
    if (!extname(filePath)) filePath += ".html";
  }
  try {
    await stat(filePath);
    return filePath;
  } catch {
    return null;
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const filePath = await resolveFile(url.pathname === "/" ? "/index.html" : url.pathname);

  if (!filePath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404 Not Found");
    return;
  }

  const body = await readFile(filePath);
  res.writeHead(200, {
    "Content-Type": TYPES[extname(filePath).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  res.end(body);
}).listen(PORT, HOST, () => {
  console.log(`Roben storefront → http://${HOST}:${PORT}`);
});
