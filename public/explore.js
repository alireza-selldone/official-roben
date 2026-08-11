/**
 * Explore page — the grid of stays.
 *
 * The category strip is built from the listings' real `room_type` attribute
 * rather than an invented taxonomy: the eight stays happen to carry eight
 * distinct types, so the strip is genuinely the shop's own vocabulary and
 * clicking one filters the grid.
 */

import { fetchListings, load, money, rating } from "./api.js";
import { createResultsMap } from "./map.js";
import { scaledCount } from "./scale.js";
import { countryName, escapeHtml, formatRange, isoDate, readStay, renderHeader, STAR_ICON } from "./ui.js";

const grid = document.getElementById("grid");
const categoryTrack = document.getElementById("categories");
const pager = document.getElementById("pager");
const lede = document.getElementById("lede");
const mapPanel = document.getElementById("map-panel");
const mapCaption = document.getElementById("map-caption");

renderHeader(document.getElementById("header"), {
  /* The explore page applies a search itself instead of navigating: the
     catalogue is already in memory, and a reload would refetch an API that has
     been seen to take 26 seconds. */
  onSearch: (params) => applySearch(params),
});

/* Mutable, because a search is applied in place rather than by reloading —
   see the onSearch handler below. */
let stay = readStay();
let query = (new URLSearchParams(location.search).get("q") || "").trim().toLowerCase();
let listings = [];

/* The chosen category lives in the URL as `type`, so it survives a search and
   a reload. It also drives whether the map is shown, so losing it silently
   used to lose the map too. */
let activeType = new URLSearchParams(location.search).get("type") || "all";

/**
 * Paged, not load-more.
 *
 * Both were on the table. Paged wins on the two things that were asked for:
 * the whole state is one integer in the URL, so back, forward and reload
 * restore the same set exactly rather than approximately; and the DOM stays a
 * fixed size instead of growing without bound, which is what made the 390px
 * page 48,463px tall. It is also the pattern this storefront's genre uses for
 * results. Load-more would have needed a "how many are shown" counter in the
 * URL and would still have left one enormous page at the end of it.
 *
 * Navigation is client-side: the catalogue is already in memory, so changing
 * page re-renders from the array instead of refetching an API that has been
 * seen to take 26 seconds.
 */
const PAGE_SIZE = 20;
let page = 1;

/* Category strip. Each entry is a room type the shop actually uses; the icon
   is chosen by keyword so a new type added in Selldone still gets a glyph. */
const TYPE_ICONS = [
  [/all/, "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"],
  [/apartment|loft|studio/, "M4 21V4h10v17M14 9h6v12M7 8h4M7 12h4M7 16h4M17 13h1M17 17h1"],
  [/villa|house/, "M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"],
  [/cabin|cottage/, "M4 21 12 4l8 17M8.5 21v-5h7v5M9.5 12h5"],
  [/suite|boutique|hotel/, "M3 19V7M3 12h13a4 4 0 0 1 4 4v3M6.5 9.5h2M3 19h18"],
  [/bungalow|beach/, "M12 3v4M4 11c2-3 5-4.5 8-4.5S18 8 20 11zM12 11v10M8 21h8"],
];

function typeIcon(label) {
  const key = label.toLowerCase();
  const match = TYPE_ICONS.find(([pattern]) => pattern.test(key));
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${match ? match[1] : "M4 20V9l8-5 8 5v11z"}"/></svg>`;
}

function renderCategories(types) {
  categoryTrack.innerHTML = ["All stays", ...types]
    .map((label) => {
      const value = label === "All stays" ? "all" : label;
      return `<button type="button" class="rb-chip${value === activeType ? " is-on" : ""}" data-type="${escapeHtml(value)}">
        ${typeIcon(label)}<span>${escapeHtml(label === "All stays" ? label : `${label}s`)}</span>
      </button>`;
    })
    .join("");
}

categoryTrack.addEventListener("click", (event) => {
  const chip = event.target.closest("[data-type]");
  if (!chip) return;
  activeType = chip.dataset.type;
  categoryTrack.querySelectorAll(".rb-chip").forEach((other) => other.classList.toggle("is-on", other === chip));

  /* A new filter is a new result set, so it starts at its first page rather
     than stranding the reader on page 4 of a three-page list. */
  page = 1;
  const params = new URLSearchParams(location.search);
  activeType === "all" ? params.delete("type") : params.set("type", activeType);
  params.delete("page");
  history.replaceState({ page }, "", `${location.pathname}${params.toString() ? `?${params}` : ""}`);
  renderGrid();
});

/* --------------------------------------------------------------------------
 * Card
 * ------------------------------------------------------------------------ */

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.6-4.7-9.2-9.1C1.6 8 3.4 4.8 6.7 4.5c2-.2 3.8 1 4.6 2.4h1.4c.8-1.4 2.6-2.6 4.6-2.4 3.3.3 5.1 3.5 3.9 6.9-1.6 4.4-9.2 9.1-9.2 9.1z"/></svg>';
const CHEVRON = (direction) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${direction === "prev" ? "M15 5 8 12l7 7" : "M9 5l7 7-7 7"}"/></svg>`;

/**
 * Extensionless on purpose. Cloudflare Pages strips `.html` and answers
 * `/stay.html` with a 307 to `/stay`, so every card click was paying a
 * redirect in production. The local dev server resolves the same path through
 * the extensionless fallback in scripts/serve.mjs, so both agree.
 */
const STAY_HREF = "./stay";

function stayParams() {
  return new URLSearchParams({ id: "", in: isoDate(stay.checkIn), out: isoDate(stay.checkOut), guests: String(stay.guests) });
}

function card(listing) {
  const score = rating(listing);
  const params = stayParams();
  params.set("id", listing.id);
  const images = listing.images.length ? listing.images : [""];

  return `
    <a class="rb-card" href="${STAY_HREF}?${params}" data-listing-id="${listing.id}" data-room-type="${escapeHtml(listing.roomType)}">
      <div class="rb-card-media" data-carousel>
        <div class="rb-track" data-track>
          ${images.map((src, index) => `<img src="${escapeHtml(src)}" alt="${escapeHtml(listing.title)} — photo ${index + 1}" loading="${index ? "lazy" : "eager"}" />`).join("")}
        </div>
        <button type="button" class="rb-card-save" data-save aria-pressed="false" aria-label="Save ${escapeHtml(listing.title)}">${HEART}</button>
        ${
          images.length > 1
            ? `<button type="button" class="rb-arrow prev" data-slide="-1" aria-label="Previous photo" hidden>${CHEVRON("prev")}</button>
               <button type="button" class="rb-arrow next" data-slide="1" aria-label="Next photo">${CHEVRON("next")}</button>
               <div class="rb-dots" data-dots>${images.map((_, index) => `<i class="${index ? "" : "is-on"}"></i>`).join("")}</div>`
            : ""
        }
      </div>
      <div class="rb-card-body">
        <div class="rb-card-title">
          <h3>${escapeHtml(listing.title)}</h3>
          ${score ? `<span class="rb-rating">${STAR_ICON}${score.toFixed(2)}</span>` : ""}
        </div>
        <div class="rb-card-meta">${escapeHtml(listing.roomType)} in ${escapeHtml(listing.city)}</div>
        <div class="rb-card-meta">${formatRange(stay.checkIn, stay.checkOut)}</div>
        <div class="rb-card-price"><b>${money(listing.price, listing.currency)}</b> <span>night</span></div>
      </div>
    </a>`;
}

/* One delegated listener for every carousel on the page. */
grid.addEventListener("click", (event) => {
  const save = event.target.closest("[data-save]");
  if (save) {
    event.preventDefault();
    save.setAttribute("aria-pressed", save.getAttribute("aria-pressed") === "true" ? "false" : "true");
    return;
  }

  const arrow = event.target.closest("[data-slide]");
  if (!arrow) return;
  event.preventDefault();

  const media = arrow.closest("[data-carousel]");
  const track = media.querySelector("[data-track]");
  const dots = [...media.querySelectorAll("[data-dots] i")];
  const index = Math.min(dots.length - 1, Math.max(0, (Number(track.dataset.index) || 0) + Number(arrow.dataset.slide)));
  track.dataset.index = index;
  track.style.transform = `translateX(-${index * 100}%)`;
  dots.forEach((dot, position) => dot.classList.toggle("is-on", position === index));
  media.querySelector(".prev").hidden = index === 0;
  media.querySelector(".next").hidden = index === dots.length - 1;
});

/* --------------------------------------------------------------------------
 * Render states
 * ------------------------------------------------------------------------ */

function skeleton() {
  /* As many placeholders as the first page will actually hold, so the grid
     does not resize under the reader when the data lands. */
  const requested = scaledCount();
  grid.innerHTML = Array.from({ length: Math.min(PAGE_SIZE, requested || 8) })
    .map(
      () => `<div class="sk-card" aria-hidden="true">
        <div class="sk-media"></div>
        <div class="sk-line" style="width:70%"></div>
        <div class="sk-line" style="width:45%"></div>
        <div class="sk-line" style="width:30%"></div>
      </div>`,
    )
    .join("");
}

function errorState(message) {
  grid.removeAttribute("aria-busy");
  grid.innerHTML = "";
  grid.insertAdjacentHTML(
    "afterend",
    `<div class="rb-error" data-error>
      <h2>We could not reach the stays just now</h2>
      <p>${escapeHtml(message)} Everything on this page is live shop data, so there is nothing to show until the connection comes back.</p>
      <button type="button" class="rb-btn" data-retry>Try again</button>
    </div>`,
  );
  document.querySelector("[data-retry]").addEventListener("click", start);
}

/* --------------------------------------------------------------------------
 * Pagination
 * ------------------------------------------------------------------------ */

const CHEV = (direction) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${direction === "prev" ? "M15 5 8 12l7 7" : "M9 5l7 7-7 7"}"/></svg>`;

/**
 * Page numbers with the middle elided, so the control stays one line whether
 * there are three pages or ten: 1 … 4 5 6 … 10.
 *
 * Short lists are shown in full. Eliding 5 pages down to "1 2 … 5" hides a
 * page behind an ellipsis for no gain, and leaves nothing to click for the
 * one in the middle.
 */
const ELIDE_ABOVE = 7;

function pageNumbers(current, total) {
  if (total <= ELIDE_ABOVE) return Array.from({ length: total }, (_, index) => index + 1);

  const wanted = new Set([1, total, current, current - 1, current + 1]);
  const shown = [...wanted].filter((number) => number >= 1 && number <= total).sort((a, b) => a - b);

  const out = [];
  shown.forEach((number, position) => {
    if (position && number - shown[position - 1] > 1) out.push("gap");
    out.push(number);
  });
  return out;
}

function renderPager(total) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  /* The default eight-listing catalogue fits on one page, and a pager with a
     single button in it is noise. */
  if (pages < 2) {
    pager.innerHTML = "";
    pager.hidden = true;
    return;
  }

  pager.hidden = false;
  pager.innerHTML = `
    <button type="button" class="rb-page-step" data-page="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Previous page">${CHEV("prev")}</button>
    ${pageNumbers(page, pages)
      .map((entry) =>
        entry === "gap"
          ? `<span class="rb-page-gap" aria-hidden="true">…</span>`
          : `<button type="button" class="rb-page-no${entry === page ? " is-on" : ""}" data-page="${entry}"${entry === page ? ' aria-current="page"' : ""}>${entry}</button>`,
      )
      .join("")}
    <button type="button" class="rb-page-step" data-page="${page + 1}" ${page === pages ? "disabled" : ""} aria-label="Next page">${CHEV("next")}</button>
    <span class="rb-page-count">Page ${page} of ${pages}</span>`;
}

/**
 * Applies a search without reloading.
 *
 * Everything the search bar can change — destination, dates, guests — is
 * already applied client-side against a catalogue that is in memory, so a full
 * navigation would only buy a refetch of a slow API and a skeleton flash. The
 * URL is updated to match so reload, back and forward still land on the same
 * result set; the stay page, which has no grid, still navigates instead.
 */
function applySearch(params) {
  query = (params.get("q") || "").trim().toLowerCase();
  activeType = params.get("type") || "all";
  page = 1;

  const url = `${location.pathname}${params.toString() ? `?${params}` : ""}`;
  history.pushState({ page }, "", url);

  /* Dates and guests are read back through the same helper the page booted
     with, so a searched-for stay and a linked-to stay are parsed identically. */
  stay = readStay();

  categoryTrack.querySelectorAll(".rb-chip").forEach((chip) => chip.classList.toggle("is-on", chip.dataset.type === activeType));
  renderGrid();
  document.querySelector(".rb-explore-head")?.scrollIntoView({ block: "start" });
}

/** Page lives in the URL, so reload and back/forward restore the same set. */
function urlForPage(number) {
  const params = new URLSearchParams(location.search);
  number > 1 ? params.set("page", String(number)) : params.delete("page");
  const query = params.toString();
  return `${location.pathname}${query ? `?${query}` : ""}`;
}

function readPage() {
  return Math.max(1, Number(new URLSearchParams(location.search).get("page")) || 1);
}

pager.addEventListener("click", (event) => {
  const button = event.target.closest("[data-page]");
  if (!button || button.disabled) return;

  page = Number(button.dataset.page);
  history.pushState({ page }, "", urlForPage(page));
  renderGrid();
  /* Back to the top of the results, not the top of the document: the header
     and the category strip stay exactly where they were. */
  document.querySelector(".rb-explore-head").scrollIntoView({ block: "start" });
});

window.addEventListener("popstate", () => {
  /* An in-place search is a history entry too, so going back has to restore
     the destination and the category as well as the page. */
  const params = new URLSearchParams(location.search);
  query = (params.get("q") || "").trim().toLowerCase();
  activeType = params.get("type") || "all";
  stay = readStay();
  page = readPage();

  categoryTrack.querySelectorAll(".rb-chip").forEach((chip) => chip.classList.toggle("is-on", chip.dataset.type === activeType));
  renderGrid();
});

/* --------------------------------------------------------------------------
 * Render states
 * ------------------------------------------------------------------------ */

function renderLede(count, cities) {
  lede.textContent = count
    ? `${count} ${count === 1 ? "home" : "homes"} across ${cities} ${cities === 1 ? "city" : "cities"}, each one hosted by someone who lives nearby. Prices shown for your dates, taxes included where they apply.`
    : "Nothing matches that yet — try another destination or a different type.";
}

/* --------------------------------------------------------------------------
 * Map
 * ------------------------------------------------------------------------ */

const resultsMap = createResultsMap(document.getElementById("results-map"), {
  hrefFor: (listing) => {
    const params = stayParams();
    params.set("id", listing.id);
    return `${STAY_HREF}?${params}`;
  },
  priceFor: (listing) => money(listing.price, listing.currency),
  ratingFor: rating,
  /* Pin hover -> card. The card is only highlighted, never scrolled to: the
     list is the thing the reader is holding their place in. */
  onHover: (id) => {
    grid.querySelectorAll(".rb-card.is-active").forEach((card) => card.classList.remove("is-active"));
    if (id === null) return;
    grid.querySelector(`[data-listing-id="${CSS.escape(String(id))}"]`)?.classList.add("is-active");
  },
});

/* Card hover -> pin, delegated so it survives every re-render. */
grid.addEventListener("mouseover", (event) => {
  const card = event.target.closest("[data-listing-id]");
  if (card) resultsMap?.highlight(card.dataset.listingId);
});
grid.addEventListener("mouseout", (event) => {
  if (event.target.closest("[data-listing-id]")) resultsMap?.highlight(null);
});

/**
 * The map appears only once a search is on — a destination typed into WHERE,
 * or a category chosen. Browsing the whole catalogue cold, it is not there.
 *
 * Unfiltered, the results span 25 cities across four continents, and a map of
 * that is a world view: mostly ocean, with the European pins stacked on top of
 * one another because 11 degrees of longitude come to about 30 pixels at that
 * zoom. It answers no question anyone was asking. Narrowed to a destination or
 * a type, the same map fits a region and starts being useful.
 */
function searchActive() {
  return Boolean(query) || activeType !== "all";
}

let mapWasVisible = false;

function syncMapVisibility() {
  const visible = searchActive();
  document.body.classList.toggle("has-map", visible);

  /* Leaflet measured itself against a hidden container, so the first time the
     panel is actually shown it has to remeasure and re-fit. */
  if (visible && !mapWasVisible) requestAnimationFrame(() => resultsMap?.resize());
  mapWasVisible = visible;
}

/* The map panel is a sticky column on a wide screen and a full-screen overlay
   on a narrow one — the same element either way, so Leaflet is never rebuilt.
   It only needs to be told to remeasure once it has been shown. */
document.querySelector("[data-open-map]").addEventListener("click", () => {
  mapPanel.classList.add("is-open");
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => resultsMap?.resize());
});

function closeMapOverlay() {
  mapPanel.classList.remove("is-open");
  document.body.style.overflow = "";
}

mapPanel.querySelector("[data-close-map]").addEventListener("click", closeMapOverlay);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mapPanel.classList.contains("is-open")) closeMapOverlay();
});

function renderGrid() {
  const visible = listings.filter((listing) => {
    const matchesType = activeType === "all" || listing.roomType === activeType;
    const haystack = `${listing.title} ${listing.city} ${countryName(listing.countryCode)}`.toLowerCase();
    return matchesType && (!query || haystack.includes(query));
  });

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  if (page > pages) page = pages; // a filter can shrink the catalogue under the current page
  const slice = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  renderLede(visible.length, new Set(visible.map((listing) => listing.city)).size);

  grid.removeAttribute("aria-busy");
  grid.innerHTML = slice.length
    ? slice.map(card).join("")
    : `<p class="rb-empty">No stays match that yet. Try another destination or a different type.</p>`;

  renderPager(visible.length);

  /* The map mirrors the page, not the whole catalogue. That is not obvious
     from looking at it once there is a pager, so the caption says so. */
  syncMapVisibility();
  resultsMap?.show(slice);
  mapCaption.textContent =
    pages > 1 ? `Showing the ${slice.length} stays on page ${page} of ${pages}` : `Showing all ${slice.length} ${slice.length === 1 ? "stay" : "stays"}`;
}

async function start() {
  document.querySelector("[data-error]")?.remove();
  grid.setAttribute("aria-busy", "true");
  page = readPage();
  skeleton();

  const result = await load(fetchListings, errorState);
  if (!result) return;

  listings = result;
  renderFooter();
  renderCategories([...new Set(listings.map((listing) => listing.roomType))].sort());
  renderGrid();
}

start();

/* --------------------------------------------------------------------------
 * Footer
 *
 * Built from the catalogue rather than hand-written, so it cannot list a city
 * the shop no longer has. Every link resolves to a view this page already
 * understands — a destination search or a type filter. Nothing that has no
 * page behind it is rendered as a link; the about column is prose, and only
 * the two external destinations that genuinely exist are linked.
 *
 * Editorial, not a report. The per-city counts are gone: "Barcelona 2" tells a
 * visitor nothing they wanted to know and made the columns read like debug
 * output. Destinations are capped at the six with the most stays — a footer is
 * a handful of good starting points, not an index of all 25 cities.
 * ------------------------------------------------------------------------ */

const FOOTER_ROWS = 6;

function renderFooter() {
  const host = document.getElementById("footer-cols");
  if (!host || !listings.length) return;

  const byCity = new Map();
  listings.forEach((listing) => {
    if (listing.city) byCity.set(listing.city, (byCity.get(listing.city) || 0) + 1);
  });
  const top = [...byCity.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, FOOTER_ROWS);
  /* Both link columns follow the same rule — the six most stocked, not an
     index. The complete set of types is one tap away in the category strip,
     and the complete set of cities is one search away. */
  const byType = new Map();
  listings.forEach((listing) => byType.set(listing.roomType, (byType.get(listing.roomType) || 0) + 1));
  const types = [...byType.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, FOOTER_ROWS);

  host.innerHTML = `
    <div class="rb-footer-col">
      <h2>Where to go</h2>
      <ul>
        ${top.map(([city]) => `<li><a href="./?q=${encodeURIComponent(city)}">${escapeHtml(city)}</a></li>`).join("")}
      </ul>
    </div>
    <div class="rb-footer-col">
      <h2>What to stay in</h2>
      <ul>
        ${types.map(([type]) => `<li><a href="./?type=${encodeURIComponent(type)}">${escapeHtml(type)}s</a></li>`).join("")}
      </ul>
    </div>
    <div class="rb-footer-col rb-footer-about">
      <h2>About Roben</h2>
      <p>
        One of two storefronts over the same Selldone shop — the same
        ${listings.filter((listing) => listing.id < 900000).length} homes and the same photographs, built as a deliberately
        different product.
      </p>
      <div class="rb-footer-links">
        <a href="https://selldone.com" rel="noopener">Selldone</a>
        <a href="https://booking.selldone.shop/vendor/" target="_blank" rel="noopener">The host-side demo</a>
      </div>
    </div>`;
}
