/**
 * Stay page — one listing, photo-first.
 *
 * WHAT IS REAL: the photography, the title and description, the city, address
 * and coordinates, the room type, the amenity codes, the star classification,
 * the guest score, and the price (converted with the shop's own exchange
 * rates). All of it comes from the Selldone listing record, read-only.
 *
 * WHAT IS GENERATED IN THE BROWSER: the individual reviews, the host identity,
 * the bed layout, and the cancellation/house-rule/safety lines. Selldone has
 * no entity for any of those — see generated.js and SELLDONE-GAPS.md. Nothing
 * generated is ever written back to the shop.
 *
 * Where the platform genuinely cannot support a feature, the page does not
 * pretend otherwise: the calendar is display-only because there is no
 * availability model, and the price breakdown has two lines because there is
 * no tax or fee engine to produce more.
 */

import { fetchListing, load, money, rating } from "./api.js";
import { buildAbout, buildBeds, buildHost, buildNeighbourhood, buildThingsToKnow, guestCapacity } from "./generated.js";
import { renderReviews } from "./reviews.js";
import { amenityIcon, amenityLabel, bedIcon, countryName, escapeHtml, formatRange, isoDate, nightsBetween, readStay, renderHeader } from "./ui.js";

const root = document.getElementById("stay");
const lightbox = document.getElementById("lightbox");
const lightboxGrid = document.getElementById("lightbox-grid");
const modal = document.getElementById("modal");

renderHeader(document.getElementById("header"), { compact: true });

const listingId = new URLSearchParams(location.search).get("id");
const stay = readStay();
const VISIBLE_AMENITIES = 10;

const ICON_SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v13M8 7l4-4 4 4M5 14v6h14v-6"/></svg>';
const ICON_HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.6-4.7-9.2-9.1C1.6 8 3.4 4.8 6.7 4.5c2-.2 3.8 1 4.6 2.4h1.4c.8-1.4 2.6-2.6 4.6-2.4 3.3.3 5.1 3.5 3.9 6.9-1.6 4.4-9.2 9.1-9.2 9.1z"/></svg>';
const ICON_GRID = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>';
const ICON_CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

function skeleton() {
  root.innerHTML = `
    <div class="sk-card" aria-hidden="true" style="gap:22px">
      <div class="sk-line" style="width:46%;height:30px"></div>
      <div class="sk-media" style="aspect-ratio:2.1/1"></div>
      <div class="sk-line" style="width:38%"></div>
      <div class="sk-line" style="width:66%"></div>
      <div class="sk-line" style="width:54%"></div>
    </div>`;
}

function errorState(message) {
  root.removeAttribute("aria-busy");
  root.innerHTML = `
    <div class="rb-error">
      <h2>This stay would not load</h2>
      <p>${escapeHtml(message)} The page reads live shop data, so there is nothing cached to fall back on.</p>
      <button type="button" class="rb-btn" data-retry>Try again</button>
      <p style="margin-top:22px"><a href="./index.html" style="text-decoration:underline">Back to all stays</a></p>
    </div>`;
  root.querySelector("[data-retry]").addEventListener("click", start);
}

/* --------------------------------------------------------------------------
 * Sections
 * ------------------------------------------------------------------------ */

function mosaic(listing) {
  const shots = listing.images.slice(0, 5);
  if (!shots.length) return "";
  return `
    <div class="rb-mosaic" data-mosaic>
      ${shots.map((src, index) => `<img src="${escapeHtml(src)}" alt="${escapeHtml(listing.title)} — photo ${index + 1}" loading="${index ? "lazy" : "eager"}" />`).join("")}
      <button type="button" class="rb-mosaic-all" data-open-photos>${ICON_GRID} Show all ${listing.images.length} photos</button>
    </div>`;
}

/** Three headline points, each derived from a real stored field. */
function highlights(listing) {
  const stars = Number(listing.attributes.star_class);
  const score = rating(listing);
  const rows = [
    [
      "M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11M12 8.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5",
      `Right in ${listing.city}`,
      listing.address || `${listing.city}, ${countryName(listing.countryCode)}`,
    ],
    ["M4 20V9l8-5 8 5v11zM9 20v-6h6v6", `${listing.amenities.length} things provided`, "From the essentials to the extras, all listed below."],
  ];
  if (stars) rows.unshift(["M12 2.5 15 9l7 .7-5.3 4.6 1.6 6.9L12 17.6 5.7 21.2l1.6-6.9L2 9.7 9 9z", `${stars}-star property`, `Scored ${score.toFixed(2)} out of 5 by the guests who have stayed.`]);

  return `
    <section class="rb-sec rb-highlights">
      ${rows
        .map(
          ([icon, title, note]) => `
        <div class="rb-highlight">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>
          <div><b>${escapeHtml(title)}</b><span>${escapeHtml(note)}</span></div>
        </div>`,
        )
        .join("")}
    </section>`;
}

/**
 * About this space — the real description, truncated, with the rest behind a
 * modal. The follow-on paragraphs are assembled from real listing fields
 * (bed layout, amenity codes, address, star class), not invented facts.
 */
function about(listing) {
  return `
    <section class="rb-sec">
      <p class="rb-prose is-clamped" data-about-preview>${escapeHtml(listing.description)}</p>
      <button type="button" class="rb-showmore" data-open-about>Show more ${ICON_CHEVRON}</button>
    </section>`;
}

function sleeping(listing) {
  const beds = buildBeds(listing);
  return `
    <section class="rb-sec">
      <h2>Where you'll sleep</h2>
      <div class="rb-beds">
        ${beds
          .map(
            (room) => `
          <div class="rb-bed-card">
            <div class="rb-bed-visual">${bedIcon(room.beds)}</div>
            <b>${escapeHtml(room.name)}</b>
            <span>${escapeHtml(room.beds)}</span>
          </div>`,
          )
          .join("")}
      </div>
    </section>`;
}

function amenities(listing) {
  const list = listing.amenities;
  if (!list.length) return "";
  return `
    <section class="rb-sec">
      <h2>What this place has</h2>
      <ul class="rb-amenities" data-amenities>
        ${list.map((code, index) => `<li${index >= VISIBLE_AMENITIES ? " hidden" : ""}>${amenityIcon(code)}<span>${escapeHtml(amenityLabel(code))}</span></li>`).join("")}
      </ul>
      ${list.length > VISIBLE_AMENITIES ? `<button type="button" class="rb-btn ghost rb-more" data-more>Show all ${list.length} amenities</button>` : ""}
    </section>`;
}

/**
 * Two-month calendar, DISPLAY ONLY.
 *
 * Selldone has no availability model for a listing — no calendar, no blocked
 * dates, no minimum stay — so there is nothing to grey out and nothing to
 * validate a range against. The calendar shows the chosen stay and no more.
 */
function calendar(listing) {
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  const first = new Date(stay.checkIn.getFullYear(), stay.checkIn.getMonth(), 1);

  const month = (offset) => {
    const start = new Date(first.getFullYear(), first.getMonth() + offset, 1);
    const label = start.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    const days = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    const cells = Array.from({ length: start.getDay() }, () => "<i></i>");

    for (let day = 1; day <= days; day += 1) {
      const date = new Date(start.getFullYear(), start.getMonth(), day, 12);
      const isStart = date.toDateString() === stay.checkIn.toDateString();
      const isEnd = date.toDateString() === stay.checkOut.toDateString();
      const inRange = date > stay.checkIn && date < stay.checkOut;
      const classes = [isStart || isEnd ? "is-edge" : "", inRange ? "is-between" : ""].filter(Boolean).join(" ");
      cells.push(`<i class="${classes}">${day}</i>`);
    }

    return `
      <div class="rb-month">
        <b>${label}</b>
        <div class="rb-month-grid">
          ${["S", "M", "T", "W", "T", "F", "S"].map((day) => `<u>${day}</u>`).join("")}
          ${cells.join("")}
        </div>
      </div>`;
  };

  return `
    <section class="rb-sec">
      <h2>${nights} night${nights === 1 ? "" : "s"} in ${escapeHtml(listing.city)}</h2>
      <p class="rb-sec-note">${formatRange(stay.checkIn, stay.checkOut)}, ${stay.checkOut.getFullYear()}</p>
      <div class="rb-calendar">${month(0)}${month(1)}</div>
    </section>`;
}

function mapSection(listing) {
  return `
    <section class="rb-sec rb-wide-sec">
      <h2>Where you'll be</h2>
      <p class="rb-sec-note">${escapeHtml(listing.city)}, ${escapeHtml(countryName(listing.countryCode))}</p>
      <div class="rb-map" data-map data-lat="${escapeHtml(listing.lat)}" data-lng="${escapeHtml(listing.lng)}"></div>
      <p class="rb-prose rb-map-note">${escapeHtml(buildNeighbourhood(listing))}</p>
      <p class="rb-sec-note">The pin shows the general area. The exact address is shared once a booking is confirmed.</p>
    </section>`;
}

function hostSection(listing, reviews) {
  const host = buildHost(listing);
  return `
    <section class="rb-sec rb-wide-sec">
      <h2>Meet your host</h2>
      <div class="rb-host-layout">
        <div class="rb-host-card">
          <div class="rb-host-avatar big">${escapeHtml(host.initial)}</div>
          <b>${escapeHtml(host.firstName)}</b>
          <span>${host.superhost ? "Trusted host" : "Host"}</span>
          <dl>
            <div><dt>${reviews.count}</dt><dd>Reviews</dd></div>
            <div><dt>${reviews.average.toFixed(2)}</dt><dd>Rating</dd></div>
            <div><dt>${host.years}</dt><dd>Years hosting</dd></div>
          </dl>
        </div>
        <div class="rb-host-detail">
          <p class="rb-prose">${escapeHtml(host.bio)}</p>
          <h3>Host details</h3>
          <p class="rb-sec-note">Response rate ${host.responseRate}%<br />Usually replies ${escapeHtml(host.responseTime)}</p>
          <button type="button" class="rb-btn ghost">Message host</button>
        </div>
      </div>
    </section>`;
}

function thingsToKnow(listing) {
  return `
    <section class="rb-sec rb-wide-sec">
      <h2>Things to know</h2>
      <div class="rb-know">
        ${buildThingsToKnow(listing, stay.checkIn)
          .map(
            (column) => `
          <div>
            <h3>${escapeHtml(column.title)}</h3>
            ${column.lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
          </div>`,
          )
          .join("")}
      </div>
    </section>`;
}

function booking(listing) {
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  return `
    <aside class="rb-booking" data-booking>
      <div class="rb-booking-price"><b>${money(listing.price, listing.currency)}</b><span>for the night</span></div>
      <div class="rb-fields">
        <div class="rb-fields-row">
          <div class="rb-field">
            <label for="checkin">Arrive</label>
            <input type="date" id="checkin" value="${isoDate(stay.checkIn)}" data-date="in" />
          </div>
          <div class="rb-field">
            <label for="checkout">Leave</label>
            <input type="date" id="checkout" value="${isoDate(stay.checkOut)}" data-date="out" />
          </div>
        </div>
        <div class="rb-field">
          <label for="guests">Guests</label>
          <select id="guests" data-guests>
            ${Array.from({ length: Math.max(4, guestCapacity(listing)) }, (_, index) => index + 1)
              .map((count) => `<option value="${count}"${count === stay.guests ? " selected" : ""}>${count} guest${count === 1 ? "" : "s"}</option>`)
              .join("")}
          </select>
        </div>
      </div>
      <button type="button" class="rb-reserve" data-reserve>Reserve</button>
      <p class="rb-booking-note" data-note>Nothing is charged — this storefront is a demonstration.</p>
      <div class="rb-breakdown" data-breakdown>${breakdown(listing, nights)}</div>
    </aside>`;
}

/**
 * The whole breakdown derives from `listing.price`, which api.js has already
 * rounded once. Nothing is rounded again here, so the multiplication printed
 * on the first line is exactly the total printed on the last.
 */
function breakdown(listing, nights) {
  const total = listing.price * nights;
  return `
    <div><u>${money(listing.price, listing.currency)} × ${nights} night${nights === 1 ? "" : "s"}</u><span>${money(total, listing.currency)}</span></div>
    <div class="total"><span>Total</span><span>${money(total, listing.currency)}</span></div>`;
}

function render(listing) {
  const score = rating(listing);
  const place = `${listing.city}, ${countryName(listing.countryCode)}`;
  const host = buildHost(listing);
  const beds = buildBeds(listing);

  root.removeAttribute("aria-busy");
  root.innerHTML = `
    <div class="rb-stay-head">
      <h1>${escapeHtml(listing.title)}</h1>
      <div class="rb-stay-actions">
        <button type="button" class="rb-linkbtn">${ICON_SHARE} Share</button>
        <button type="button" class="rb-linkbtn">${ICON_HEART} Save</button>
      </div>
    </div>

    ${mosaic(listing)}

    <div class="rb-stay-cols">
      <div>
        <section class="rb-sec rb-lede">
          <h2>Entire ${escapeHtml(listing.roomType.toLowerCase())} in ${escapeHtml(place)}</h2>
          <p>${guestCapacity(listing)} guests · ${beds.length} ${beds.length === 1 ? "room" : "rooms"} · ${escapeHtml(listing.subtitle)}</p>
          <div class="rb-host-row">
            <div class="rb-host-avatar">${escapeHtml(host.initial)}</div>
            <div>
              <b>Hosted by ${escapeHtml(host.firstName)}</b>
              <span>${host.years} years hosting${score ? ` · ${score.toFixed(2)} out of 5` : ""}</span>
            </div>
          </div>
        </section>

        ${highlights(listing)}
        ${about(listing)}
        ${sleeping(listing)}
        ${amenities(listing)}
        ${calendar(listing)}
      </div>

      ${booking(listing)}
    </div>

    <div id="reviews-mount"></div>
    ${mapSection(listing)}
    <div id="host-mount"></div>
    ${thingsToKnow(listing)}

    <div class="rb-mobile-bar">
      <button type="button" class="rb-mobile-price" data-open-breakdown aria-haspopup="dialog">
        <span><b>${money(listing.price, listing.currency)}</b> night</span>
        <small>${formatRange(stay.checkIn, stay.checkOut)}</small>
      </button>
      <button type="button" class="rb-btn" data-reserve>Reserve</button>
    </div>`;

  const reviews = renderReviews(listing, document.getElementById("reviews-mount"), modal);
  document.getElementById("host-mount").innerHTML = hostSection(listing, reviews);

  root.setAttribute("data-stay-loaded", listing.id);
  wire(listing);
  drawMap(listing);
}

/* --------------------------------------------------------------------------
 * Behaviour
 * ------------------------------------------------------------------------ */

function openAbout(listing) {
  const paragraphs = buildAbout(listing, amenityLabel);
  modal.innerHTML = `
    <div class="rb-modal-panel" role="dialog" aria-modal="true" aria-label="About this space">
      <button type="button" class="rb-modal-close" data-close aria-label="Close">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
      <div class="rb-modal-scroll">
        <div class="rb-modal-inner">
          <h2>About this space</h2>
          ${paragraphs
            .map((paragraph) => {
              const [head, ...rest] = paragraph.split("\n");
              return rest.length ? `<h3>${escapeHtml(head)}</h3><p class="rb-prose">${escapeHtml(rest.join(" "))}</p>` : `<p class="rb-prose">${escapeHtml(head)}</p>`;
            })
            .join("")}
        </div>
      </div>
    </div>`;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}

/**
 * Price details as a bottom sheet, for phones.
 *
 * Below 900px the booking widget is hidden — a 372px card does not belong in a
 * 390px viewport — which left the nightly rate on the sticky bar and the line
 * items and total nowhere at all. The sheet restores them without reflowing
 * the page.
 *
 * The body is cloned from the live widget's `[data-breakdown]` rather than
 * rebuilt here, so the sheet cannot drift from what the desktop widget shows:
 * the widget is display:none, not absent, and its date handler keeps that
 * markup current. One source for the arithmetic, as with the price itself.
 */
function openBreakdownSheet(listing) {
  const breakdownHtml = root.querySelector("[data-breakdown]")?.innerHTML || "";
  modal.innerHTML = `
    <div class="rb-modal-panel rb-modal-sheet" role="dialog" aria-modal="true" aria-label="Price details">
      <button type="button" class="rb-modal-close" data-close aria-label="Close price details">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
      <div class="rb-modal-scroll">
        <div class="rb-modal-inner">
          <h2>Price details</h2>
          <div class="rb-booking-price"><b>${money(listing.price, listing.currency)}</b><span>for the night</span></div>
          <div class="rb-breakdown">${breakdownHtml}</div>
          <p class="rb-booking-note">Nothing is charged — this storefront is a demonstration.</p>
        </div>
      </div>
    </div>`;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function wire(listing) {
  root.querySelector("[data-open-breakdown]")?.addEventListener("click", () => openBreakdownSheet(listing));

  root.querySelector("[data-more]")?.addEventListener("click", (event) => {
    root.querySelectorAll("[data-amenities] li").forEach((item) => item.removeAttribute("hidden"));
    event.currentTarget.remove();
  });

  root.querySelector("[data-open-about]")?.addEventListener("click", () => openAbout(listing));

  root.querySelectorAll("[data-reserve]").forEach((button) =>
    button.addEventListener("click", () => {
      const note = root.querySelector("[data-note]");
      if (note) note.textContent = "This is a demonstration storefront — the reservation stops here.";
    }),
  );

  const openPhotos = () => {
    lightboxGrid.innerHTML = listing.images
      .map((src, index) => `<img src="${escapeHtml(src)}" alt="${escapeHtml(listing.title)} — photo ${index + 1}" loading="lazy" />`)
      .join("");
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
  };

  root.querySelector("[data-open-photos]")?.addEventListener("click", openPhotos);
  root.querySelectorAll("[data-mosaic] img").forEach((image) => image.addEventListener("click", openPhotos));

  /* Re-price on a date change. Only the nights count moves — there is no
     availability API to ask whether the new range is bookable at all. */
  root.querySelectorAll("[data-date]").forEach((input) =>
    input.addEventListener("change", () => {
      const from = new Date(`${root.querySelector('[data-date="in"]').value}T12:00:00`);
      const to = new Date(`${root.querySelector('[data-date="out"]').value}T12:00:00`);
      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) return;
      root.querySelector("[data-breakdown]").innerHTML = breakdown(listing, nightsBetween(from, to));
      root.querySelector(".rb-mobile-bar small").textContent = formatRange(from, to);
    }),
  );
}

/**
 * Leaflet map on the listing's genuine stored coordinates. Kept calm on
 * purpose: one marker, zoom controls, no clustering, no popups — the section
 * answers "roughly where is this" and nothing more.
 */
function drawMap(listing) {
  const host = root.querySelector("[data-map]");
  const lat = Number(listing.lat);
  const lng = Number(listing.lng);
  if (!host || !window.L || !Number.isFinite(lat) || !Number.isFinite(lng)) return;

  const map = window.L.map(host, { center: [lat, lng], zoom: 14, scrollWheelZoom: false, attributionControl: true });
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  window.L.marker([lat, lng], {
    icon: window.L.divIcon({
      className: "rb-pin-wrap",
      html: '<span class="rb-pin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11"/><circle cx="12" cy="10" r="2.6"/></svg></span>',
      iconSize: [40, 40],
      iconAnchor: [20, 38],
    }),
  }).addTo(map);

  /* Leaflet caches the container size at init; the section is still settling
     when this runs, so measure again once the browser has laid it out. */
  requestAnimationFrame(() => map.invalidateSize());
  new ResizeObserver(() => map.invalidateSize()).observe(host);
}

/* Modal + lightbox dismissal, shared by every overlay on the page. */
function closeOverlays() {
  lightbox.hidden = true;
  modal.hidden = true;
  document.body.style.overflow = "";
}

lightbox.querySelector("[data-close]").addEventListener("click", closeOverlays);
modal.addEventListener("click", (event) => {
  if (event.target === modal || event.target.closest("[data-close]")) closeOverlays();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeOverlays();
});

/* ---------------------------------------------------------------------------
 * Focus management for the shared overlay
 *
 * Watching the `hidden` attribute rather than hooking each opener: the price
 * sheet, "About this space" and the reviews dialog all raise the same element,
 * and reviews.js raises it from its own module. One observer covers all three
 * and cannot be forgotten by a fourth.
 * ------------------------------------------------------------------------- */

let focusBeforeOverlay = null;

new MutationObserver(() => {
  if (modal.hidden) {
    focusBeforeOverlay?.focus();
    focusBeforeOverlay = null;
    return;
  }
  /* The opener still holds focus at this point, so it is what we return to. */
  focusBeforeOverlay = document.activeElement;
  modal.querySelector("[data-close]")?.focus();
}).observe(modal, { attributes: true, attributeFilter: ["hidden"] });

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

modal.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const stops = [...modal.querySelectorAll(FOCUSABLE)].filter((element) => element.offsetParent !== null);
  if (!stops.length) return;

  const first = stops[0];
  const last = stops[stops.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

async function start() {
  if (!listingId) {
    errorState("No stay was requested.");
    return;
  }
  root.setAttribute("aria-busy", "true");
  root.removeAttribute("data-stay-loaded");
  skeleton();

  const listing = await load(() => fetchListing(listingId), errorState);
  if (!listing) return;

  document.title = `${listing.title} — Roben`;
  render(listing);
}

start();
