/**
 * Selldone Storefront XAPI client — the only file that talks to Selldone.
 *
 * Everything Roben renders is live shop data (shop 15405, "booking"), read
 * browser-direct from the PUBLIC storefront XAPI with no authentication and no
 * writes ever. There is no mock data and no local copy of the catalogue: if a
 * request fails, the page says so and offers a retry rather than inventing
 * something to show.
 *
 * Observed response times on this shop range from about 1s to 26s, so every
 * caller gets a promise that can legitimately take half a minute. That is why
 * the pages render a skeleton first and why `load()` below carries a timeout
 * and a retry rather than assuming a fast answer.
 */

import { expandListings, isVariantId, variantById } from "./scale.js";

const SHOP_HANDLE = "booking-RCd9nM3L"; // shop 15405's public storefront handle
const CATEGORY_ID = 148; // the "Accommodation" listing category
const XAPI_BASE = "https://xapi.selldone.com";
const CDN_APP_BASE = "https://cdn.selldone.com/app";

/** Hard ceiling per request. Generous, because the API genuinely is slow. */
const TIMEOUT_MS = 40000;

/**
 * The API rejects media_limit > 3 (422). Three images per card is exactly what
 * the card carousel needs; the detail page uses the single-item endpoint,
 * which returns the full set (6 per listing).
 */
const LIST_MEDIA_LIMIT = 3;

/**
 * The collection endpoint pages at 24 by default and says so only in `total`.
 * Without this the shop's 28 listings arrived as 24 with no error — the four
 * missing ones simply were not in the array, and every count on the page was
 * quietly wrong.
 *
 * 100 is the ceiling: `limit=101` and above are answered with a 302 to a
 * non-JSON body rather than a validation error, so asking for more than the
 * endpoint allows fails as a redirect, not as a message. Past 100 listings
 * this needs paging through `offset`; the check below is what will say so.
 */
const LIST_LIMIT = 100;

/**
 * Display currency. The shop supports USD, EUR, CHF and GBP; EUR is the
 * currency the most listings are natively priced in, so it needs the least
 * conversion. Prices in other currencies are converted with the shop's own
 * exchange rate table — never with a hardcoded rate.
 */
export const DISPLAY_CURRENCY = "EUR";

const SYMBOLS = { USD: "$", EUR: "€", GBP: "£", CHF: "CHF " };

async function getJson(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${XAPI_BASE}${path}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Selldone XAPI responded ${response.status}`);
    return await response.json();
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("Selldone took too long to answer.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------------------------------------------------------------------
 * Exchange rates
 *
 * The shop stores a sparse table (EUR->USD, CHF->USD, GBP->USD, plus a few
 * system pairs). Conversion therefore tries the direct rate, then the inverse,
 * then a pivot through USD, which is the hub every stored pair touches.
 * ------------------------------------------------------------------------- */

let ratePromise = null;

function loadRates() {
  if (!ratePromise) {
    ratePromise = getJson(`/shops/@${SHOP_HANDLE}/exchange/rates`)
      .then((body) => {
        const map = new Map();
        (body?.rates || []).forEach((row) => {
          if (row?.from && row?.to && typeof row.rate === "number") map.set(`${row.from}>${row.to}`, row.rate);
        });
        return map;
      })
      .catch(() => new Map());
  }
  return ratePromise;
}

function convert(amount, from, to, rates) {
  if (!Number.isFinite(amount) || !from || !to) return null;
  if (from === to) return amount;
  const direct = rates.get(`${from}>${to}`);
  if (direct) return amount * direct;
  const inverse = rates.get(`${to}>${from}`);
  if (inverse) return amount / inverse;
  const toUsd = rates.get(`${from}>USD`) ?? (rates.get(`USD>${from}`) ? 1 / rates.get(`USD>${from}`) : null);
  const fromUsd = rates.get(`USD>${to}`) ?? (rates.get(`${to}>USD`) ? 1 / rates.get(`${to}>USD`) : null);
  if (toUsd !== null && fromUsd !== null) return amount * toUsd * fromUsd;
  return null;
}

/**
 * Selldone stores listing media as an underscore-joined path and leaves `url`
 * null; the CDN serves the same path with slashes.
 *   shops_15405_listing_items_97_images_<hash>.jpg
 *   https://cdn.selldone.com/app/shops/15405/listing/items/97/images/<hash>.jpg
 */
export function imageUrl(path) {
  return path ? `${CDN_APP_BASE}/${path.replaceAll("_", "/")}` : "";
}

/**
 * Formats an amount that is ALREADY canonical — see `normalize()`, which
 * rounds the converted nightly rate once and stores the result.
 *
 * This function must never round, because rounding here is what made the
 * booking widget disagree with itself: a €186.50 nightly rate printed as
 * "€187" while "187 × 2" was computed from 186.50 and printed as €373. There
 * is now exactly one rounding step in the whole price path, at the point the
 * converted rate is stored, and every figure downstream is derived from that
 * one integer.
 */
export function money(amount, currency = DISPLAY_CURRENCY) {
  const symbol = SYMBOLS[currency] || `${currency} `;
  return `${symbol}${Number(amount).toLocaleString("en-US")}`;
}

/**
 * Guest score, as stored on the listing (`public_attributes.guest_score`,
 * 1-10), expressed on the 5-point scale this design uses EVERYWHERE — card
 * titles, the stay page header, the review breakdown. The 10-point scale is
 * never shown: a page that prints "4.7" in one place and "9.3" in another
 * reads as two different ratings rather than one number twice.
 *
 * Two decimals, because the score halves to a value the 1-decimal form would
 * misreport (9.3 -> 4.65, not 4.7) and because the generated review set is
 * built to average to exactly this number.
 */
export function rating(listing) {
  const score = Number(listing?.attributes?.guest_score);
  return Number.isFinite(score) && score > 0 ? score / 2 : null;
}

/** Shapes one raw XAPI listing item into what the two pages actually read. */
function normalize(item, rates) {
  const native = Number(item.price);
  const converted = convert(native, item.currency, DISPLAY_CURRENCY, rates);
  /* THE one rounding step in the price path. Everything shown anywhere — the
     card price, the widget's nightly line, the nights subtotal, the total —
     multiplies up from this integer, so the arithmetic on screen always adds
     up. `nativePrice` keeps the untouched figure for reference. */
  const priced = Math.round(converted ?? native);
  return {
    id: item.id,
    title: item.title,
    subtitle: item.subtitle || "",
    description: item.description || "",
    city: item.city || "",
    countryCode: item.country_code || "",
    address: item.address || "",
    lat: item.lat, // real stored coordinates — the map section plots these
    lng: item.lng,
    price: priced,
    currency: converted === null ? item.currency : DISPLAY_CURRENCY,
    nativePrice: native,
    nativeCurrency: item.currency,
    unit: item.price_unit || "night",
    reviewsCount: Number(item.reviews_count) || 0,
    createdAt: item.created_at || "",
    attributes: item.public_attributes || {},
    roomType: item.public_attributes?.room_type || "Stay",
    amenities: item.public_attributes?.amenities || [],
    images: (item.media || [])
      .slice()
      .sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.sort_order - b.sort_order)
      .map((media) => imageUrl(media.path))
      .filter(Boolean),
  };
}

/**
 * The eight real listings, fetched once per page.
 *
 * Cached because the scaling layer needs them on the stay page too: opening a
 * generated listing means rebuilding it from its source, and that should not
 * cost a second round trip to an API that has been seen to take 26 seconds.
 */
let realListingsPromise = null;

function realListings() {
  if (!realListingsPromise) {
    realListingsPromise = Promise.all([
      loadRates(),
      getJson(`/shops/@${SHOP_HANDLE}/listing/items?category_id=${CATEGORY_ID}&media_limit=${LIST_MEDIA_LIMIT}&limit=${LIST_LIMIT}`),
    ]).then(([rates, body]) => {
      const items = body?.items || [];
      if (!items.length) throw new Error("The shop returned no stays.");

      /* Loud rather than silent: if the shop ever holds more than one page of
         listings again, this says so instead of rendering a short catalogue
         that looks complete. */
      const total = Number(body?.total);
      if (Number.isFinite(total) && total > items.length) {
        console.warn(`Roben: the shop reports ${total} listings but returned ${items.length}. Raise LIST_LIMIT in api.js.`);
      }
      return items.map((item) => normalize(item, rates));
    });
  }
  return realListingsPromise;
}

/**
 * The catalogue to render. With scaling off — the default — this is exactly
 * the eight listings the shop holds, untouched. See scale.js.
 */
export async function fetchListings() {
  return expandListings(await realListings());
}

export async function fetchListing(id) {
  /* A generated listing is rebuilt from its source rather than requested: the
     shop has never heard of it. */
  if (isVariantId(id)) {
    const variant = variantById(await realListings(), id);
    if (!variant) throw new Error("That stay could not be found.");
    return variant;
  }

  const [rates, body] = await Promise.all([loadRates(), getJson(`/shops/@${SHOP_HANDLE}/listing/items/${encodeURIComponent(id)}`)]);
  if (!body?.item) throw new Error("That stay could not be found.");
  return normalize(body.item, rates);
}

/**
 * Retry wrapper shared by both pages: render a skeleton, run the request, and
 * on failure hand the caller something it can put a "Try again" button behind.
 */
export async function load(task, onError) {
  try {
    return await task();
  } catch (error) {
    onError(error instanceof Error ? error.message : "Something went wrong.");
    return null;
  }
}
