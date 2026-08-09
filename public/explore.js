/**
 * Explore page — the grid of stays.
 *
 * The category strip is built from the listings' real `room_type` attribute
 * rather than an invented taxonomy: the eight stays happen to carry eight
 * distinct types, so the strip is genuinely the shop's own vocabulary and
 * clicking one filters the grid.
 */

import { fetchListings, load, money, rating } from "./api.js";
import { countryName, escapeHtml, formatRange, isoDate, readStay, renderHeader, STAR_ICON } from "./ui.js";

const grid = document.getElementById("grid");
const categoryTrack = document.getElementById("categories");

renderHeader(document.getElementById("header"));

const stay = readStay();
const query = (new URLSearchParams(location.search).get("q") || "").trim().toLowerCase();
let listings = [];
let activeType = "all";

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
  renderGrid();
});

/* --------------------------------------------------------------------------
 * Card
 * ------------------------------------------------------------------------ */

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.6-4.7-9.2-9.1C1.6 8 3.4 4.8 6.7 4.5c2-.2 3.8 1 4.6 2.4h1.4c.8-1.4 2.6-2.6 4.6-2.4 3.3.3 5.1 3.5 3.9 6.9-1.6 4.4-9.2 9.1-9.2 9.1z"/></svg>';
const CHEVRON = (direction) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${direction === "prev" ? "M15 5 8 12l7 7" : "M9 5l7 7-7 7"}"/></svg>`;

function stayParams() {
  return new URLSearchParams({ id: "", in: isoDate(stay.checkIn), out: isoDate(stay.checkOut), guests: String(stay.guests) });
}

function card(listing) {
  const score = rating(listing);
  const params = stayParams();
  params.set("id", listing.id);
  const images = listing.images.length ? listing.images : [""];

  return `
    <a class="rb-card" href="./stay.html?${params}" data-listing-id="${listing.id}" data-room-type="${escapeHtml(listing.roomType)}">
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
          <h3>${escapeHtml(listing.roomType)} in ${escapeHtml(listing.city)}</h3>
          ${score ? `<span class="rb-rating">${STAR_ICON}${score.toFixed(2)}</span>` : ""}
        </div>
        <div class="rb-card-meta">${escapeHtml(listing.subtitle || countryName(listing.countryCode))}</div>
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
  grid.innerHTML = Array.from({ length: 8 })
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

function renderGrid() {
  const visible = listings.filter((listing) => {
    const matchesType = activeType === "all" || listing.roomType === activeType;
    const haystack = `${listing.title} ${listing.city} ${countryName(listing.countryCode)}`.toLowerCase();
    return matchesType && (!query || haystack.includes(query));
  });

  grid.removeAttribute("aria-busy");
  grid.innerHTML = visible.length
    ? visible.map(card).join("")
    : `<p class="rb-empty">No stays match that yet. Try another destination or a different type.</p>`;
}

async function start() {
  document.querySelector("[data-error]")?.remove();
  grid.setAttribute("aria-busy", "true");
  skeleton();

  const result = await load(fetchListings, errorState);
  if (!result) return;

  listings = result;
  renderCategories([...new Set(listings.map((listing) => listing.roomType))].sort());
  renderGrid();
}

start();
