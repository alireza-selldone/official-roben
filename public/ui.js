/**
 * Shared chrome and small helpers: the Roben mark, the sticky header with its
 * expanding search pill, and the formatting bits both pages need.
 *
 * The header is rendered from here rather than duplicated in two HTML files so
 * the explore page and the stay page cannot drift apart.
 */

import { addMonths, fromKey, startOfDay, twoMonths } from "./calendar.js";
import { openDismissable } from "./overlay.js";
import { renderThemeSwitcher } from "./theme.js";

/* ---------------------------------------------------------------------------
 * Wordmark
 *
 * "Roben" reads as a robin, so the mark is a bird reduced to two strokes: a
 * round body and a wing lifting out of it, drawn in the warm accent. Original
 * artwork for this project — the Lodera doorway mark is not reused here.
 * ------------------------------------------------------------------------- */
export const WORDMARK = `
<a class="rb-wordmark" href="./" aria-label="Roben — home">
  <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path d="M16 3.4c6.1 0 10.6 4.3 10.6 9.9 0 5-3 8.4-7.4 9.9l2.6 5.4h-4.3l-2.3-4.9c-.4 0-.8.1-1.2.1-6.1 0-10.6-4.3-10.6-10S9.9 3.4 16 3.4Z" fill="currentColor" opacity=".16"/>
    <path d="M5.4 22.8c4-.6 6.9-2.6 8.7-6 1.8-3.4 2-7 .6-10.9 5.7 1.1 9.6 5.2 10.6 10.6.9 4.7-1.2 8.9-5 10.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="20.4" cy="12.2" r="1.5" fill="currentColor"/>
  </svg>
  <span>roben</span>
</a>`;

const COUNTRIES = {
  CH: "Switzerland",
  DE: "Germany",
  ES: "Spain",
  FR: "France",
  ID: "Indonesia",
  IT: "Italy",
  US: "United States",
  GB: "United Kingdom",
};

export function countryName(code) {
  return COUNTRIES[code] || code || "";
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
}

/* ---------------------------------------------------------------------------
 * Amenities
 *
 * Selldone stores amenities as a flat array of lowercase codes with no
 * taxonomy attached — no labels, no icons, no grouping. So the label is
 * derived from the code (underscores to spaces, sentence case) with overrides
 * only where that reads badly, and the icon is chosen by keyword.
 * ------------------------------------------------------------------------- */
const AMENITY_LABELS = {
  wifi: "Fast wifi",
  tv: "Flat-screen TV",
  aircon: "Air conditioning",
  bbq: "Barbecue grill",
  ac: "Air conditioning",
  pet_friendly: "Pets welcome",
  non_smoking: "Non-smoking",
  family_rooms: "Family friendly",
  coffee_machine: "Coffee machine",
  workspace: "Desk and workspace",
  private_bathroom: "Private bathroom",
  ensuite: "En-suite bathroom",
  bathtub: "Bathtub",
  sea_view: "Sea view",
  lake_view: "Lake view",
  city_view: "City view",
  mountain_view: "Mountain view",
  safe: "In-room safe",
};

/**
 * One glyph per amenity code, covering all 34 codes the eight listings
 * actually use. Explicit rather than keyword-matched: a keyword rule quietly
 * collapsed distinct amenities onto one icon (a coffee machine, a dishwasher
 * and a kitchen all drew cutlery, and "desk and workspace" drew a television),
 * which reads as a rendering bug rather than a taxonomy.
 */
const AMENITY_ICONS = {
  wifi: "M2 9c5.5-5 14.5-5 20 0M5.5 12.5c3.6-3.2 9.4-3.2 13 0M9 16c1.8-1.5 4.2-1.5 6 0M12 20v.01",
  /* A pot rather than an oven, so it cannot be mistaken for the dishwasher's
     box at 21px. */
  kitchen: "M2 10h18v3a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7zM20 11h2v4h-2M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4",
  dishwasher: "M4 3h16v18H4zM4 8h16M8 12h8v6H8zM7 5.5h.01M10 5.5h.01",
  coffee_machine: "M5 3h14v8H5zM9 14h6v5H9zM8 19h8M9 7h6",
  breakfast: "M4 10h13a4 4 0 0 1 0 8H4zM17 12h1.5a2.5 2.5 0 0 1 0 5H17M4 10V6h9v4",
  restaurant: "M6 3v8a2 2 0 0 0 4 0V3M8 11v10M16 3c-1.5 1-2 3-2 5s.5 3 2 3v10",
  bar: "M4 4h16l-8 8v7M8 19h8",
  bbq: "M5 4h14l-3 8H8zM8 12l-2 8M16 12l2 8M9.5 20h5",
  parking: "M4 4h16v16H4zM9 17V8h3.5a2.5 2.5 0 0 1 0 5H9",
  aircon: "M3 5h18v7H3zM6 15v3M10 15v4M14 15v3M18 15v4",
  heating: "M6 3v18M10 3v18M14 3v18M18 3v18M4 7h16M4 17h16",
  fireplace: "M4 21V7h16v14M12 18a3 3 0 0 0 3-3c0-2-3-3-2-6-2 1-4 3-4 6a3 3 0 0 0 3 3z",
  tv: "M2 4h20v13H2zM8 21h8M12 17v4",
  washer: "M4 3h16v18H4zM12 9a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9M7 6h.01M10 6h.01",
  workspace: "M5 5h14v8H5zM3 17h18l-2-4H5zM10 20h4",
  elevator: "M5 2h14v20H5zM10 8l2-2 2 2M10 16l2 2 2-2",
  safe: "M4 4h16v16H4zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M12 12h2.5M8 20v1M16 20v1",
  private_bathroom: "M12 3v4M8 21a4 4 0 0 1 8 0M6 11h12a6 6 0 0 0-12 0M9 15v.01M12 17v.01M15 15v.01",
  bathtub: "M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM7 12V6a2 2 0 0 1 4 0M4 19l-1 2M20 19l1 2",
  hot_tub: "M4 12h16v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM8 8c0-2 2-2 2-4M12 8c0-2 2-2 2-4M16 8c0-2 2-2 2-4",
  pool: "M2 17c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0M2 21c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0M7 14V5a2 2 0 0 1 4 0M15 14V5a2 2 0 0 1 4 0M7 9h4M15 9h4",
  beach_access: "M12 4a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9M12 13v8M12 21h4",
  gym: "M5 8v8M8 6v12M16 6v12M19 8v8M8 12h8",
  garden: "M12 21v-6M12 15a5 5 0 0 1 0-10 5 5 0 0 1 0 10M5 21h14",
  terrace: "M3 10h18L12 3zM6 10v11M18 10v11M6 16h12M3 21h18",
  balcony: "M4 3h16M4 3v7M20 3v7M3 10h18M7 10v11M12 10v11M17 10v11M3 21h18",
  sea_view: "M17 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M2 14c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0M2 19c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0",
  lake_view: "M17 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M3 15l5-5 4 4 3-3 6 6M2 20c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0",
  mountain_view: "M2 19l7-11 4 6 3-4 6 9zM16 4a2.2 2.2 0 1 1 0 4.4A2.2 2.2 0 0 1 16 4",
  city_view: "M3 21V9l5-3v5l5-3v6l5-3v10zM7 13h.01M12 15h.01M17 16h.01",
  family_rooms: "M8 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4M16.5 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M4 20v-3a4 4 0 0 1 8 0v3M13 20v-3.5a3.5 3.5 0 0 1 7 0V20",
  pet_friendly:
    "M5 7.5a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2M19 7.5a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2M9 4a1.6 1.6 0 1 1 0 3.2A1.6 1.6 0 0 1 9 4M15 4a1.6 1.6 0 1 1 0 3.2A1.6 1.6 0 0 1 15 4M12 12c-3 0-6 2-6 5.2 0 1.6 1.4 2.8 3 2.2.9-.3 2-.3 3-.3s2.1 0 3 .3c1.6.6 3-.6 3-2.2C18 14 15 12 12 12",
  non_smoking: "M3 14h13v4H3zM19 14h2v4h-2M16.5 11c1.5-1 1.5-3 0-4M4 4l16 16",
  front_desk_24h: "M4 18h16M6 18a6 6 0 0 1 12 0M12 6V4M9 21h6",
};

export function amenityLabel(code) {
  if (AMENITY_LABELS[code]) return AMENITY_LABELS[code];
  const words = String(code).replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function amenityIcon(code) {
  /* A code with no glyph gets a neutral tick rather than a wrong picture. */
  const path = AMENITY_ICONS[code] || "M4 12.5l5 5 11-11";
  return `<svg class="rb-amenity-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
}

/**
 * Bed glyph for the "Where you'll sleep" cards, chosen from the bed
 * description. Selldone stores no photograph-to-room mapping, so these cards
 * show an illustrated bed rather than an arbitrary listing photo — a kitchen
 * shot captioned "Bedroom" is worse than no photo at all.
 */
export function bedIcon(beds) {
  const double = /king|queen|double/.test(beds);
  const sofa = /sofa|daybed/.test(beds);
  const path = sofa
    ? "M3 12V8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4M2 12h20v6H2zM5 18v2M19 18v2M6 12V9h12v3"
    : double
      ? "M3 18V6M21 18v-6M3 12h18M6 9h5a2 2 0 0 1 0 4H6zM13 9h5a2 2 0 0 1 0 4h-5zM3 18h18M3 21v-3M21 21v-3"
      : "M4 18V7M20 18v-6M4 12h16M7 9h4a2 2 0 0 1 0 4H7zM4 18h16M4 21v-3M20 21v-3";
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
}

export const STAR_ICON = '<svg class="rb-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 15 9l7 .7-5.3 4.6 1.6 6.9L12 17.6 5.7 21.2l1.6-6.9L2 9.7 9 9z"/></svg>';

/* ---------------------------------------------------------------------------
 * The selected stay
 *
 * Dates and guests live in the URL so a card's link carries them to the stay
 * page and the booking widget prices the same nights the card quoted. The
 * default is the coming weekend — a placeholder, since Selldone has no
 * availability calendar to validate a range against.
 * ------------------------------------------------------------------------- */
export function defaultStay() {
  const checkIn = new Date();
  checkIn.setHours(12, 0, 0, 0);
  checkIn.setDate(checkIn.getDate() + ((5 - checkIn.getDay() + 7) % 7 || 7));
  const checkOut = new Date(checkIn);
  checkOut.setDate(checkOut.getDate() + 2);
  return { checkIn, checkOut, guests: 2 };
}

export const isoDate = (date) => date.toISOString().slice(0, 10);

export function readStay() {
  const params = new URLSearchParams(location.search);
  const fallback = defaultStay();
  const checkIn = params.get("in") ? new Date(`${params.get("in")}T12:00:00`) : fallback.checkIn;
  const checkOut = params.get("out") ? new Date(`${params.get("out")}T12:00:00`) : fallback.checkOut;
  const guests = Number(params.get("guests")) || fallback.guests;
  const valid = !Number.isNaN(checkIn) && !Number.isNaN(checkOut) && checkOut > checkIn;
  return valid ? { checkIn, checkOut, guests } : { ...fallback, guests };
}

export const nightsBetween = (from, to) => Math.max(1, Math.round((to - from) / 86400000));

export function formatRange(from, to) {
  const month = (date) => date.toLocaleDateString("en-GB", { month: "short" });
  return month(from) === month(to)
    ? `${month(from)} ${from.getDate()} – ${to.getDate()}`
    : `${month(from)} ${from.getDate()} – ${month(to)} ${to.getDate()}`;
}

/* ---------------------------------------------------------------------------
 * Header + search pill
 * ------------------------------------------------------------------------- */

const SEARCH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.5 4.5"/></svg>';


const CHEV = (direction) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${direction === "prev" ? "M15 5 8 12l7 7" : "M9 5l7 7-7 7"}"/></svg>`;

const GUEST_ROWS = [
  ["adults", "Adults", "13 or above"],
  ["children", "Children", "Ages 2 – 12"],
  ["infants", "Infants", "Under 2"],
  ["pets", "Pets", "Assistance animals always welcome"],
];

/**
 * Field summary, in the reference's shape: infants and pets are named only
 * when present, and neither counts as a guest.
 *
 * Only `adults + children` is a guest count, and it is the only figure that
 * leaves this component. Selldone stores one capacity number per listing and
 * nothing about who fills it, so the breakdown is presentational — recorded in
 * SELLDONE-GAPS.md rather than pretended otherwise.
 */
function guestSummary({ adults, children, infants, pets }) {
  const guests = adults + children;
  if (!guests && !infants && !pets) return "Add guests";

  const parts = [];
  if (guests) parts.push(`${guests} guest${guests === 1 ? "" : "s"}`);
  if (infants) parts.push(`${infants} infant${infants === 1 ? "" : "s"}`);
  if (pets) parts.push(`${pets} pet${pets === 1 ? "" : "s"}`);
  return parts.join(", ");
}

/**
 * Destinations, counted from the catalogue the shop actually returns.
 *
 * Fetched lazily on first focus and cached inside api.js, so on the explore
 * page the listings are already in hand and this costs nothing; on the stay
 * page it is one request, and only if the reader opens the field.
 */
let destinationsPromise = null;

function destinations() {
  if (!destinationsPromise) {
    destinationsPromise = import("./api.js")
      .then((api) => api.fetchListings())
      .then((listings) => {
        const counts = new Map();
        listings.forEach((listing) => {
          if (!listing.city) return;
          const entry = counts.get(listing.city) || { city: listing.city, country: countryName(listing.countryCode), count: 0 };
          entry.count += 1;
          counts.set(listing.city, entry);
        });
        return [...counts.values()].sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
      })
      .catch(() => []);
  }
  return destinationsPromise;
}

/**
 * @param onSearch  Called with the new URLSearchParams instead of navigating,
 *                  when the page can apply a search itself. The explore page
 *                  passes one — it already holds the catalogue, and reloading
 *                  would refetch an API that has been seen to take 26 seconds.
 *                  The stay page passes nothing and gets a navigation, because
 *                  there is no grid there to update.
 */
export function renderHeader(target, { compact = false, onSearch = null } = {}) {
  const stay = readStay();
  const params = new URLSearchParams(location.search);
  const count = (name, fallback = 0) => {
    const value = Number(params.get(name));
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  };

  /* The whole breakdown round-trips through the URL. `guests` remains the
     total, because that is the only figure the shop can act on and the stay
     page reads it, but adults/children/infants/pets come back exactly as they
     were left rather than collapsing into adults. */
  const state = {
    where: (params.get("q") || "").trim(),
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    adults: Math.max(1, params.has("adults") ? count("adults", 1) : stay.guests),
    children: count("children"),
    infants: count("infants"),
    pets: count("pets"),
    hover: null,
    month: new Date(stay.checkIn.getFullYear(), stay.checkIn.getMonth(), 1),
  };

  target.innerHTML = `
    <div class="rb-header-inner${compact ? " is-compact" : ""}">
      ${WORDMARK}
      <!-- The segments are divs with role="button", NOT <button> elements: a
           <button> may not contain another <button> or an <input>, and the
           parser closes the outer one on sight. -->
      <form class="rb-search" data-search autocomplete="off">
        <div class="rb-search-seg" role="button" tabindex="-1" data-seg="where">
          <span class="rb-seg-label">Where</span>
          <input
            type="text"
            name="where"
            class="rb-seg-input"
            value="${escapeHtml(state.where)}"
            placeholder="Search destinations"
            aria-label="Where"
            aria-autocomplete="list"
            autocomplete="off"
          />
        </div>
        <span class="rb-search-rule"></span>
        <div class="rb-search-seg" role="button" tabindex="0" data-seg="when" aria-haspopup="dialog" aria-expanded="false">
          <span class="rb-seg-label">When</span>
          <span class="rb-seg-value" data-seg-value="when">${formatRange(state.checkIn, state.checkOut)}</span>
        </div>
        <span class="rb-search-rule"></span>
        <div class="rb-search-seg is-last" role="button" tabindex="0" data-seg="who" aria-haspopup="dialog" aria-expanded="false">
          <span class="rb-seg-label">Who</span>
          <span class="rb-seg-value" data-seg-value="who">${escapeHtml(guestSummary(state))}</span>
        </div>
        <button type="submit" class="rb-search-go" aria-label="Search stays">${SEARCH_ICON}<span>Search</span></button>

        <div class="rb-pop rb-pop-where" data-pop="where" role="listbox" aria-label="Destinations" hidden></div>
        <div class="rb-pop rb-pop-when" data-pop="when" role="dialog" aria-label="Choose dates" hidden></div>
        <div class="rb-pop rb-pop-who" data-pop="who" role="dialog" aria-label="Choose guests" hidden></div>
      </form>
      <nav class="rb-header-links">
        <!-- The host side of this same shop is the Lodera demo: a different
             storefront over the same 28 listings. Roben is guest-facing and
             deliberately has no dashboard of its own. -->
        <a
          class="rb-dashboard"
          href="https://booking.selldone.shop/vendor/"
          target="_blank"
          rel="noopener"
          title="Opens Lodera, the host-side storefront over this same Selldone shop"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v4h-7zM13 12h7v8h-7zM4 15h7v5H4z"/></svg>
          <span>Host dashboard</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7"/></svg>
        </a>
        <span data-theme-switcher></span>
      </nav>
    </div>`;

  wireSearch(target.querySelector("[data-search]"), state, onSearch);
  renderThemeSwitcher(target.querySelector("[data-theme-switcher]"));
}

function wireSearch(form, state, onSearch) {
  const pops = {
    where: form.querySelector('[data-pop="where"]'),
    when: form.querySelector('[data-pop="when"]'),
    who: form.querySelector('[data-pop="who"]'),
  };
  const segs = {
    where: form.querySelector('[data-seg="where"]'),
    when: form.querySelector('[data-seg="when"]'),
    who: form.querySelector('[data-seg="who"]'),
  };

  let openName = null;
  let closeActive = null;

  const setValue = (name, text) => {
    const node = form.querySelector(`[data-seg-value="${name}"]`);
    if (node) node.textContent = text;
  };

  const close = () => closeActive?.();

  /** One opener for all three, so their behaviour cannot drift apart. */
  function open(name) {
    if (openName === name) return;
    closeActive?.();

    const panel = pops[name];
    const seg = segs[name];
    openName = name;
    panel.hidden = false;
    form.classList.add("is-open");
    seg.classList.add("is-active");
    seg.setAttribute("aria-expanded", "true");

    closeActive = openDismissable({
      panel,
      trigger: seg,
      /* WHERE keeps focus in its own input — moving it into the list would
         stop the reader typing, which is the whole point of that field. */
      focusFirst: name !== "where",
      onClose: () => {
        panel.hidden = true;
        seg.classList.remove("is-active");
        seg.setAttribute("aria-expanded", "false");
        form.classList.remove("is-open");
        openName = null;
        closeActive = null;
      },
    });
  }

  segs.when.addEventListener("click", () => open("when"));
  segs.who.addEventListener("click", () => open("who"));
  /* Opened explicitly on click as well as on focus. Relying on the focus event
     alone left the panel shut whenever focus arrived without the window being
     active — which is also how it behaves under an automated browser. */
  segs.where.addEventListener("click", () => {
    open("where");
    form.where.focus();
  });
  form.where.addEventListener("focus", () => open("where"));

  [segs.when, segs.who].forEach((seg) => {
    seg.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      seg.click();
    });
  });

  /* -------------------------------------------------------------------------
   * WHERE
   * ---------------------------------------------------------------------- */

  let allDestinations = [];
  let activeIndex = -1;

  const visibleDestinations = () => {
    const typed = form.where.value.trim().toLowerCase();
    return allDestinations.filter((entry) => !typed || entry.city.toLowerCase().includes(typed) || entry.country.toLowerCase().includes(typed));
  };

  function paintWhere() {
    const typed = form.where.value.trim();
    const shown = visibleDestinations();

    pops.where.innerHTML = shown.length
      ? `<p class="rb-pop-title">${typed ? "Matching destinations" : "Destinations in the catalogue"}</p>
         <ul class="rb-dest-list">${shown
           .map(
             (entry, index) => `
           <li>
             <button type="button" class="rb-dest${index === activeIndex ? " is-active" : ""}" role="option" aria-selected="${index === activeIndex}" data-city="${escapeHtml(entry.city)}">
               <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11M12 8.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5"/></svg>
               <span class="rb-dest-name"><b>${escapeHtml(entry.city)}</b><em>${escapeHtml(entry.country)}</em></span>
               <span class="rb-dest-count">${entry.count} stay${entry.count === 1 ? "" : "s"}</span>
             </button>
           </li>`,
           )
           .join("")}</ul>`
      : `<p class="rb-pop-empty">Nothing in the catalogue matches “${escapeHtml(typed)}”.</p>`;
  }

  function chooseCity(city) {
    form.where.value = city;
    state.where = city;
    close();
  }

  destinations().then((list) => {
    allDestinations = list;
    paintWhere();
  });

  form.where.addEventListener("input", () => {
    activeIndex = -1;
    paintWhere();
  });

  form.where.addEventListener("keydown", (event) => {
    const shown = visibleDestinations();
    if (!shown.length) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      activeIndex = (activeIndex + step + shown.length) % shown.length;
      paintWhere();
      pops.where.querySelector(".rb-dest.is-active")?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      chooseCity(shown[activeIndex].city);
    }
  });

  pops.where.addEventListener("click", (event) => {
    const button = event.target.closest("[data-city]");
    if (button) chooseCity(button.dataset.city);
  });

  /* -------------------------------------------------------------------------
   * WHEN — the stay page's calendar, with selection on top
   * ---------------------------------------------------------------------- */

  const today = startOfDay(new Date());

  function paintWhen() {
    const atStart = state.month.getFullYear() === today.getFullYear() && state.month.getMonth() === today.getMonth();
    const hint = state.checkIn && !state.checkOut ? "Choose a checkout date" : `${nightsBetween(state.checkIn, state.checkOut)} nights`;

    pops.when.innerHTML = `
      <div class="rb-cal-nav">
        <button type="button" class="rb-cal-arrow" data-month="-1" aria-label="Previous month"${atStart ? " disabled" : ""}>${CHEV("prev")}</button>
        <button type="button" class="rb-cal-arrow" data-month="1" aria-label="Next month">${CHEV("next")}</button>
      </div>
      ${twoMonths(state.month, { checkIn: state.checkIn, checkOut: state.checkOut, hover: state.hover, minDate: today, interactive: true })}
      <div class="rb-pop-foot">
        <span class="rb-pop-hint">${hint}</span>
        <button type="button" class="rb-linklike" data-clear-dates>Clear dates</button>
      </div>`;
  }

  pops.when.addEventListener("click", (event) => {
    const arrow = event.target.closest("[data-month]");
    if (arrow) {
      state.month = addMonths(state.month, Number(arrow.dataset.month));
      paintWhen();
      return;
    }

    if (event.target.closest("[data-clear-dates]")) {
      const fresh = defaultStay();
      state.checkIn = fresh.checkIn;
      state.checkOut = fresh.checkOut;
      state.hover = null;
      setValue("when", formatRange(state.checkIn, state.checkOut));
      paintWhen();
      return;
    }

    const cell = event.target.closest("[data-date]");
    if (!cell) return;
    const picked = fromKey(cell.dataset.date);

    /* First click opens a range, a later date closes it, anything else starts
       again from the date just clicked. */
    if (!state.checkIn || state.checkOut || picked <= state.checkIn) {
      state.checkIn = picked;
      state.checkOut = null;
    } else {
      state.checkOut = picked;
    }

    state.hover = null;
    /* Half a range is not a range: formatRange would render "Aug 16 – 16". */
    const oneDay = `${state.checkIn.toLocaleDateString("en-GB", { month: "short" })} ${state.checkIn.getDate()}`;
    setValue("when", state.checkOut ? formatRange(state.checkIn, state.checkOut) : `${oneDay} – add date`);
    paintWhen();
  });

  /* Hover preview, only while a checkout is still outstanding. */
  pops.when.addEventListener("mouseover", (event) => {
    if (!state.checkIn || state.checkOut) return;
    const cell = event.target.closest("[data-date]");
    if (!cell) return;
    const hovered = fromKey(cell.dataset.date);
    if (state.hover && hovered.getTime() === state.hover.getTime()) return;
    state.hover = hovered;
    paintWhen();
  });

  /* -------------------------------------------------------------------------
   * WHO
   * ---------------------------------------------------------------------- */

  function paintWho() {
    pops.who.innerHTML = GUEST_ROWS.map(([key, label, hint]) => {
      const floor = key === "adults" ? 1 : 0;
      return `
      <div class="rb-guest-row">
        <div class="rb-guest-label">
          <b>${label}</b>
          <span>${hint}</span>
        </div>
        <div class="rb-guest-steps">
          <button type="button" class="rb-step" data-guest="${key}" data-delta="-1" aria-label="Fewer ${label.toLowerCase()}"${state[key] <= floor ? " disabled" : ""}>−</button>
          <output data-guest-value="${key}">${state[key]}</output>
          <button type="button" class="rb-step" data-guest="${key}" data-delta="1" aria-label="More ${label.toLowerCase()}">+</button>
        </div>
      </div>`;
    }).join("");
  }

  pops.who.addEventListener("click", (event) => {
    const button = event.target.closest("[data-guest]");
    if (!button) return;
    const key = button.dataset.guest;
    const floor = key === "adults" ? 1 : 0;
    state[key] = Math.min(16, Math.max(floor, state[key] + Number(button.dataset.delta)));
    setValue("who", guestSummary(state));
    paintWho();
  });

  paintWhere();
  paintWhen();
  paintWho();

  /* -------------------------------------------------------------------------
   * Submit
   *
   * Behaviour deliberately unchanged in this pass — see the pass notes for
   * what it does today.
   * ---------------------------------------------------------------------- */

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    close();

    const params = new URLSearchParams(location.search);
    const where = form.where.value.trim();
    where ? params.set("q", where) : params.delete("q");

    params.set("in", isoDate(state.checkIn));
    params.set("out", isoDate(state.checkOut || state.checkIn));

    /* The total is what capacity is judged on; the breakdown rides along so
       the field can be reopened as it was left. */
    params.set("guests", String(Math.max(1, state.adults + state.children)));
    params.set("adults", String(state.adults));
    ["children", "infants", "pets"].forEach((key) => (state[key] ? params.set(key, String(state[key])) : params.delete(key)));

    /* A new search is a new result set, so it starts at its first page.
       Carrying `page` over landed the reader on page 3 of something that
       usually had no page 3. `id` goes for the same reason: searching from a
       stay page was dragging that listing's id into the results URL, where it
       means nothing. */
    params.delete("page");
    params.delete("id");

    /* `./` rather than `./index.html`: Cloudflare Pages strips the extension
       and answers the explicit file with a 307. The dev server serves the
       directory index for the same path, so both agree. */
    if (onSearch) onSearch(params);
    else location.href = `./?${params}`;
  });
}
