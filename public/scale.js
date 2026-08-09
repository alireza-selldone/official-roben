/**
 * ============================================================================
 * SYNTHETIC SCALING LAYER — CLIENT-SIDE ONLY, OFF BY DEFAULT
 * ============================================================================
 *
 * The shop holds eight listings. Filters, map clustering and pagination cannot
 * be judged against eight of anything: eight pins never overlap, eight cards
 * never paginate, and a price filter over eight rows tells you nothing. This
 * module expands the eight real listings into a catalogue of up to 200 so
 * those features can be built and demonstrated.
 *
 * **Nothing here is written to Selldone.** The shop is read exactly as before,
 * read-only; the copies exist for the lifetime of the page and nowhere else.
 * The real eight are always returned first and are never modified — a variant
 * is a new object built from a source listing's values.
 *
 * OFF BY DEFAULT. Without `?scale=` in the URL and with SCALE_TO left at 0,
 * `expandListings` returns the eight real listings untouched, so the default
 * storefront is exactly what it was.
 *
 * DETERMINISTIC. Every variant is seeded from its own index, not from the
 * requested total, so `?scale=100` and `?scale=200` agree on their first 100
 * entries and two loads of the same URL produce byte-identical catalogues.
 * Screenshots stay comparable between passes and a bug found at index 57 is
 * still at index 57 tomorrow. There is no `Math.random()` here.
 *
 * See SELLDONE-GAPS.md for why this exists and what Selldone would need for it
 * not to.
 */

/**
 * Flip this instead of using a query string. Same cap, same behaviour:
 * 0 (or anything below the real count) means "just the real listings".
 */
export const SCALE_TO = 0;

/** Above this the browser, not the design, becomes the subject of the demo. */
const MAX_SCALE = 200;

/**
 * Variant ids start here so they cannot collide with a real listing id (the
 * real ones are two-digit) and so `isVariantId` is a range check rather than a
 * lookup. They stay NUMERIC on purpose: generated.js derives review counts,
 * host names and seeds from `listing.id` arithmetically, and a string id like
 * "104-v7" would turn all of that into NaN.
 */
const VARIANT_ID_BASE = 900000;

export const isVariantId = (id) => Number(id) >= VARIANT_ID_BASE;

/** Mulberry32 — same seed, same sequence, forever. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (list, index) => list[((index % list.length) + list.length) % list.length];

/* ---------------------------------------------------------------------------
 * Copy pools
 *
 * Titles follow the real catalogue's shape — "Downtown Loft Paris" — so a
 * generated row does not stand out in the grid. Qualifiers are deliberately
 * geography-neutral: "Lakeside" on a Paris flat would be a lie about a real
 * city, and these copies sit beside real listings.
 * ------------------------------------------------------------------------- */

const QUALIFIERS = [
  "Sunlit", "Quiet", "Garden", "Courtyard", "Rooftop", "Parkside", "Corner", "Attic",
  "Grand", "Little", "Modern", "Classic", "Bright", "Restored", "Hidden", "Central",
  "Upper", "Old Town", "Terrace", "Morning", "Amber", "Linden", "Willow", "Chestnut",
];

const SUBTITLES = [
  "A quiet street, minutes from the centre",
  "Light on three sides, all day",
  "Small, considered and well kept",
  "Room to spread out after a long day",
  "A calm base between the sights",
  "Half a block from the morning market",
  "Recently restored, softly furnished",
  "Good coffee downstairs, quiet upstairs",
  "Wide windows and a slow morning",
  "Space for four without feeling shared",
  "A short walk to almost everything",
  "Warm floors and a deep bathtub",
];

const DESCRIPTIONS = [
  "A bright {type} a short walk from the middle of {city}, with {amenities} and room for {guests}.",
  "This {type} sits on a quiet street in {city} and keeps the noise outside. {amenities} are all provided, and it sleeps {guests}.",
  "A calm, well-kept {type} in {city}. Expect {amenities}, and enough space for {guests} without anyone tripping over anyone.",
  "Somewhere to settle rather than pass through: a {type} in {city} with {amenities}, comfortable for {guests}.",
  "A restored {type} close to the centre of {city}, sleeping {guests}. {amenities} come as standard.",
];

/* ---------------------------------------------------------------------------
 * How far a copy may drift from its source
 * ------------------------------------------------------------------------- */

/** ~±500m of latitude, so copies in one city scatter instead of stacking. */
const LAT_JITTER = 0.0045;
const LNG_JITTER = 0.0065;

/** Nightly rate varies within ±30% of the source. */
const PRICE_SPREAD = 0.3;

/**
 * Guest score range, one decimal, giving ratings of 4.00–4.90 on the 5-point
 * scale. The floor is not arbitrary: generated.js lays out a star
 * distribution that averages *exactly* to the score, and below about 4.0 that
 * layout cannot be built from a 20-review set without going negative. Widening
 * this range means fixing `starDistribution` first.
 */
const SCORE_MIN = 8.0;
const SCORE_MAX = 9.8;

/** Review counts stay multiples of 20 — see generated.js for why that matters. */
const REVIEW_STEPS = 9; // 20 … 180

/** Reads the requested size from the URL, falling back to the constant above. */
export function scaledCount() {
  const requested = Number(new URLSearchParams(location.search).get("scale")) || SCALE_TO;
  if (!Number.isFinite(requested) || requested <= 0) return 0;
  return Math.min(Math.floor(requested), MAX_SCALE);
}

/**
 * The real listings grouped by city.
 *
 * Copies are generated *per city, from that city's own listings*, rather than
 * being generated from any listing and then relabelled with a different city.
 * The difference is visible: a copy keeps its source's photography, so moving
 * it to another city put the Barcelona villa under "Villa in Rome". Round-robin
 * across the groups still spreads the catalogue evenly — with eight cities and
 * 92 copies that is 11 or 12 each, 12 or 13 including the real one.
 */
function cityGroups(listings) {
  const groups = new Map();
  listings.forEach((listing) => {
    if (!listing.city) return;
    if (!groups.has(listing.city)) groups.set(listing.city, []);
    groups.get(listing.city).push(listing);
  });
  return [...groups.values()];
}

/**
 * Builds variant number `index` (0-based) from its source listing.
 *
 * Seeded by the index alone, so this is a pure function of (real listings,
 * index) — which is what makes two loads, and two different `?scale=` values,
 * produce the same row in the same place.
 */
function buildVariant(listings, index, takenTitles) {
  const groups = cityGroups(listings);
  /* Round-robin over cities, then over the listings within the chosen city, so
     the spread stays even and every copy is a copy of something already in
     that city. */
  const group = groups[index % groups.length];
  const source = group[Math.floor(index / groups.length) % group.length];
  const random = seeded(index * 2654435761 + 17);

  const place = { city: source.city, countryCode: source.countryCode, lat: Number(source.lat), lng: Number(source.lng) };
  const type = source.roomType;

  let title = "";
  for (let attempt = 0; attempt < QUALIFIERS.length; attempt += 1) {
    title = `${pick(QUALIFIERS, index + attempt)} ${type} ${place.city}`;
    if (!takenTitles.has(title)) break;
  }
  takenTitles.add(title);

  const price = Math.max(1, Math.round(source.price * (1 - PRICE_SPREAD + random() * PRICE_SPREAD * 2)));
  const guestScore = Math.round((SCORE_MIN + random() * (SCORE_MAX - SCORE_MIN)) * 10) / 10;
  const reviewsCount = 20 * (1 + Math.floor(random() * REVIEW_STEPS));

  /* The API caps media_limit at 3, so a source may carry as few as three
     images. Rotating the order gives each copy a different lead photo without
     assuming a fourth exists. */
  const rotation = index % Math.max(1, source.images.length);
  const images = source.images.length ? [...source.images.slice(rotation), ...source.images.slice(0, rotation)] : [];

  const amenityWords = source.amenities.slice(0, 3).map((code) => code.replaceAll("_", " ")).join(", ") || "the essentials";
  const guests = source.roomType.toLowerCase() === "studio" ? "two" : "four";

  return {
    ...source,
    id: VARIANT_ID_BASE + index,
    title,
    subtitle: pick(SUBTITLES, index * 5 + 2),
    description: pick(DESCRIPTIONS, index * 7 + 3)
      .replaceAll("{type}", type.toLowerCase())
      .replaceAll("{city}", place.city)
      .replaceAll("{amenities}", amenityWords)
      .replaceAll("{guests}", guests),
    city: place.city,
    countryCode: place.countryCode,
    address: "",
    lat: (place.lat + (random() - 0.5) * 2 * LAT_JITTER).toFixed(6),
    lng: (place.lng + (random() - 0.5) * 2 * LNG_JITTER).toFixed(6),
    price,
    nativePrice: price,
    nativeCurrency: source.currency,
    reviewsCount,
    images,
    /* A fresh attributes object — mutating the source's would change the real
       listing that this copy was derived from. */
    attributes: { ...source.attributes, guest_score: guestScore },
  };
}

/**
 * Returns the catalogue to render: the real listings untouched, followed by
 * however many copies are needed to reach `count`.
 */
export function expandListings(listings, count = scaledCount()) {
  if (!count || count <= listings.length) return listings;

  const takenTitles = new Set(listings.map((listing) => listing.title));
  const variants = [];
  for (let index = 0; index < count - listings.length; index += 1) {
    variants.push(buildVariant(listings, index, takenTitles));
  }
  return [...listings, ...variants];
}

/** Rebuilds one variant by id, for the stay page opened straight from a link. */
export function variantById(listings, id) {
  const index = Number(id) - VARIANT_ID_BASE;
  if (!Number.isInteger(index) || index < 0) return null;

  /* Titles are deduplicated against everything before them, so the same set
     has to be rebuilt to land on the same title this row had in the grid. */
  const takenTitles = new Set(listings.map((listing) => listing.title));
  let variant = null;
  for (let cursor = 0; cursor <= index; cursor += 1) variant = buildVariant(listings, cursor, takenTitles);
  return variant;
}
