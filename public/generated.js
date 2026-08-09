/**
 * ============================================================================
 * LOCALLY GENERATED CONTENT — NOT SELLDONE DATA
 * ============================================================================
 *
 * Every value produced by this file is invented in the browser. Nothing here
 * is read from, or written back to, the shop. This project is READ-ONLY
 * against Selldone shop 15405 (Lodera depends on that data), and no generated
 * review, host or policy is ever persisted anywhere.
 *
 * WHY IT EXISTS
 * Selldone's listing model has no entity for any of the following, so a
 * storefront that wants to look like a real travel marketplace has to supply
 * them itself:
 *
 *   - REVIEWS. `reviews_count` is 0 on all eight listings and there is no
 *     review record under a listing item at all — no author, no body, no
 *     per-category score, no distribution. The only rating the platform
 *     stores is a single `public_attributes.guest_score` number.
 *   - HOSTS. `company` is null on every listing; there is no host identity,
 *     no years-hosting, no response rate, no bio.
 *   - BED / ROOM INVENTORY. A listing has one free-text `room_type` string.
 *     There are no rooms, no beds, no occupancy.
 *   - POLICIES. No cancellation terms, house rules, or safety declarations.
 *
 * The full list, with what Selldone would need to add, is in
 * SELLDONE-GAPS.md.
 *
 * ANCHORED TO REAL DATA WHERE IT CAN BE
 * The generation is not free-floating. Every review set averages to *exactly*
 * the listing's real stored guest score, the topic chips are derived from the
 * listing's real amenity codes, and the host's city, the bed count's room type
 * and the house rules' pet and smoking lines all come from real fields. The
 * fabricated part is the prose, the names and the distribution — not the
 * numbers those things are arranged around.
 *
 * DETERMINISTIC
 * Everything is seeded from the listing id, so a given property shows the same
 * reviews, the same host and the same bed layout on every load and in every
 * screenshot. No `Math.random()` anywhere.
 *
 * Following the same policy as the Lodera project, the page itself does not
 * label this content as sample data. It is documented here and in
 * SELLDONE-GAPS.md instead.
 */

import { rating } from "./api.js";

/* Small deterministic PRNG (mulberry32). Same seed, same sequence, forever. */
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

const pick = (list, index) => list[index % list.length];

/* ---------------------------------------------------------------------------
 * Reviewers
 * ------------------------------------------------------------------------- */

const REVIEWERS = [
  ["Marit", "Utrecht, Netherlands"], ["Tomás", "Porto, Portugal"], ["Freya", "Bristol, United Kingdom"],
  ["Nikolai", "Tallinn, Estonia"], ["Aiko", "Osaka, Japan"], ["Rosa", "Valencia, Spain"],
  ["Callum", "Glasgow, United Kingdom"], ["Ines", "Lisbon, Portugal"], ["Bastien", "Lyon, France"],
  ["Dagny", "Bergen, Norway"], ["Priya", "Pune, India"], ["Lorenzo", "Bologna, Italy"],
  ["Hanne", "Aarhus, Denmark"], ["Mateo", "Montevideo, Uruguay"], ["Saskia", "Ghent, Belgium"],
  ["Ewan", "Dunedin, New Zealand"], ["Amara", "Lagos, Nigeria"], ["Jonas", "Leipzig, Germany"],
  ["Clara", "Montréal, Canada"], ["Rafael", "Seville, Spain"], ["Tuva", "Uppsala, Sweden"],
  ["Declan", "Cork, Ireland"], ["Yuki", "Sapporo, Japan"], ["Milena", "Ljubljana, Slovenia"],
  ["Theo", "Antwerp, Belgium"], ["Noor", "Rotterdam, Netherlands"], ["Sander", "Groningen, Netherlands"],
  ["Beatriz", "Curitiba, Brazil"], ["Anders", "Odense, Denmark"], ["Chiara", "Trieste, Italy"],
  ["Owen", "Cardiff, United Kingdom"], ["Leila", "Casablanca, Morocco"], ["Viktor", "Brno, Czechia"],
  ["Marisol", "Oaxaca, Mexico"], ["Fionn", "Galway, Ireland"], ["Anneke", "Haarlem, Netherlands"],
  ["Emil", "Malmö, Sweden"], ["Sofia", "Thessaloniki, Greece"], ["Rhys", "Swansea, United Kingdom"],
  ["Ilse", "Nijmegen, Netherlands"], ["Kwame", "Accra, Ghana"], ["Elif", "Izmir, Türkiye"],
  ["Joana", "Braga, Portugal"], ["Henrik", "Turku, Finland"],
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const STAY_LENGTHS = ["Stayed a few nights", "Stayed one night", "Stayed about a week", "Stayed a weekend", "Stayed over a week"];

/* ---------------------------------------------------------------------------
 * Review prose
 *
 * All original wording, written for this project. Placeholders: {city},
 * {type} (lowercased room type), {host} (host first name).
 * ------------------------------------------------------------------------- */

const OPENERS_5 = [
  "We arrived late and still felt settled within ten minutes.",
  "This is the rare listing where the photographs undersell the place.",
  "Three days here and we were already working out how to come back.",
  "The {type} is exactly as described, which after a few disappointing trips felt like a small luxury.",
  "{host} had everything ready before we got there, down to a note about the neighbours' cat.",
  "Quiet, bright, and far more spacious in person than we expected.",
  "One of the easiest stays we have had in {city}.",
  "Everything worked. Lights, water pressure, locks, the lot.",
  "We booked for two nights and extended to four on the second morning.",
  "It felt like staying in someone's home rather than a rental, in the best way.",
  "Spotless on arrival and thoughtfully stocked.",
  "A genuinely lovely base for a first visit to {city}.",
];

const OPENERS_4 = [
  "A comfortable, well-kept {type} that did everything we needed it to.",
  "Good stay overall — we would book it again without hesitating.",
  "Clean, quiet and easy to get into, which covers most of what matters.",
  "Solid choice if you want to be near the centre without paying centre prices.",
  "We enjoyed our week here and left with only very small notes.",
  "Nice place, straightforward host, no surprises.",
  "The {type} suited our trip well and {host} answered quickly whenever we asked anything.",
  "Comfortable and well located, with a couple of things we would mention.",
];

const OPENERS_LOW = [
  "Mixed feelings about this one.",
  "The location is genuinely good; the {type} itself needed a little attention.",
  "Fine for a short stay, less so for a longer one.",
  "Not quite what we expected, though nothing went badly wrong.",
  "A decent stay held back by a few small things.",
  "Comfortable enough, but we would look around before booking again.",
];

const CLOSERS_5 = [
  "We would recommend it to anyone without qualification.",
  "Thank you for a really easy trip.",
  "Booking again next spring.",
  "Five stars without hesitating.",
  "If you are weighing this one up, book it.",
  "Genuinely sorry to leave.",
];

const CLOSERS_4 = [
  "Would happily stay again.",
  "A good, reliable place to come back to.",
  "Worth the price for what you get.",
  "Small notes aside, we enjoyed it.",
  "Recommended, with the usual caveat that you should read the listing carefully.",
];

const CLOSERS_LOW = [
  "It may suit a shorter trip better than ours.",
  "Others may not notice any of this.",
  "Worth knowing before you book rather than after.",
  "We would consider it again at the right price.",
];

const NIGGLES = [
  "The street noise picks up early on weekday mornings.",
  "The hot water took a while to come through each morning.",
  "The stairs are steeper than the photographs suggest.",
  "It could do with one more lamp in the living area.",
  "The kitchen bin is small for a longer stay.",
  "Getting a taxi late at night took longer than we hoped.",
];

/* Amenity-specific detail sentences, keyed by the shop's real amenity codes.
   Only codes a listing actually carries are ever used, so a property without a
   fireplace never gets a sentence about one. */
const AMENITY_NOTES = {
  wifi: "The wifi was quick enough for a full day of calls.",
  kitchen: "We cooked most evenings; the kitchen has everything you would actually reach for.",
  parking: "Having the parking space included saved us a daily hunt.",
  fireplace: "We lit the fire on the first night and barely moved afterwards.",
  lake_view: "Watching the light change over the water in the morning was the highlight.",
  sea_view: "Waking up to the sea from the bedroom window is worth the booking on its own.",
  city_view: "The view over the rooftops is better than any photograph manages.",
  mountain_view: "The mountains sit right there in the window, which never got old.",
  pool: "The pool was clean every day and never crowded.",
  aircon: "The air conditioning kept up through a genuinely hot week.",
  heating: "It stayed warm through some fairly grim weather.",
  washer: "The washing machine meant we packed half of what we normally would.",
  terrace: "We ate on the terrace every evening.",
  garden: "The garden is a lovely spot to sit with a coffee.",
  bbq: "We used the grill twice and it was spotless both times.",
  workspace: "The desk is a proper working setup, not a token table.",
  elevator: "The lift matters more than you think with luggage.",
  coffee_machine: "The coffee machine is a serious one and we used it constantly.",
  bathtub: "The bath after a long walking day was very welcome.",
  gym: "The gym is small but had everything we needed.",
  pet_friendly: "Our dog was genuinely welcome rather than merely tolerated.",
  family_rooms: "There was room for the children to spread out without being on top of us.",
  dishwasher: "Small thing, but having a dishwasher changed how we ate.",
  tv: "The television was handy on the one rainy evening.",
  private_bathroom: "The bathroom is a good size and everything was spotless.",
  safe: "The safe was useful for passports while we were out.",
  balcony: "The balcony caught the sun for most of the afternoon.",
};

/* ---------------------------------------------------------------------------
 * Reviews
 * ------------------------------------------------------------------------- */

/**
 * Star distribution that averages to EXACTLY the property's real score.
 *
 * The count is always a multiple of 20, which guarantees that
 * `score/2 * count` is a whole number (guest_score carries one decimal), so
 * the headline average, the distribution bars and the individual review stars
 * are all the same number rather than three that nearly agree.
 */
function starDistribution(target, count) {
  let deficit = Math.round((5 - target) * count); // how many stars to give up
  const counts = { 5: count, 4: 0, 3: 0, 2: 0, 1: 0 };

  const spend = (star, maximum) => {
    const cost = 5 - star;
    const take = Math.min(maximum, Math.floor(deficit / cost));
    counts[star] += take;
    counts[5] -= take;
    deficit -= take * cost;
  };

  spend(1, Math.max(0, Math.round(count * 0.015)));
  spend(2, Math.max(0, Math.round(count * 0.02)));
  spend(3, Math.max(0, Math.round(count * 0.05)));
  spend(4, count); // whatever is left comes off one star at a time
  return counts;
}

export function buildReviews(listing) {
  const target = rating(listing);
  if (!target) return { count: 0, average: 0, items: [], counts: {} };

  const random = seeded(listing.id * 7919);
  /* A synthetic listing brings its own review count (see scale.js) so the
     catalogue shows a believable spread; the real eight report
     `reviews_count: 0` and fall back to the id-derived 40/60/80. Both are
     multiples of 20, which is what keeps the average exact. */
  const count = listing.reviewsCount > 0 ? listing.reviewsCount : 40 + 20 * (listing.id % 3);
  const counts = starDistribution(target, count);
  const host = buildHost(listing).firstName;
  const type = listing.roomType.toLowerCase();
  const notes = listing.amenities.map((code) => AMENITY_NOTES[code]).filter(Boolean);

  /* Lay the stars out, then shuffle deterministically so the lower ratings are
     scattered through the set rather than sitting in a block at the end. */
  const stars = [];
  for (let star = 5; star >= 1; star -= 1) for (let n = 0; n < counts[star]; n += 1) stars.push(star);
  for (let index = stars.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [stars[index], stars[swap]] = [stars[swap], stars[index]];
  }

  const fill = (text) => text.replaceAll("{city}", listing.city).replaceAll("{type}", type).replaceAll("{host}", host);

  /**
   * Compose a body from the pools, then guarantee it has not been written
   * before. Drawing each fragment independently is not enough on its own: with
   * 60 reviews and pools of 6-16 the index arithmetic lands on the same
   * combination more than once, and two identical reviews side by side in the
   * modal is the one thing that gives a generated set away instantly.
   */
  const seen = new Set();
  const compose = (star, index, short) => {
    const openers = star === 5 ? OPENERS_5 : star === 4 ? OPENERS_4 : OPENERS_LOW;
    const closers = star === 5 ? CLOSERS_5 : star === 4 ? CLOSERS_4 : CLOSERS_LOW;
    const base = index + listing.id;
    const spread = Math.max(1, notes.length);

    /* `base` gives each review a different starting combination; `attempt`
       then walks the combination space like an odometer — the opener advances
       every attempt, the detail every full turn of the openers, the closer
       every full turn of both. Because that mapping is injective, N attempts
       produce N genuinely different bodies, so the retry can never run out and
       fall back to repeating one. Stepping all the fragments together (the
       first version of this) only visited a thin diagonal of the space and did
       collide, which is how eight identical reviews reached a screenshot. */
    for (let attempt = 0; attempt < 90; attempt += 1) {
      const opener = pick(openers, base + attempt);
      const turn = Math.floor(attempt / openers.length);
      const detail = notes.length ? pick(notes, base + turn) : "";
      const niggle = star <= 4 ? pick(NIGGLES, base + turn) : "";
      const closer = pick(closers, base + Math.floor(attempt / (openers.length * spread)));

      /* Every fourth review is a one-liner. Real review sets are not uniform,
         and a wall of identically-shaped paragraphs reads as generated. The
         one-liner pool is the smallest, so once its openers are spoken for a
         short review grows a second sentence rather than repeating one. */
      const body =
        short && attempt < openers.length
          ? opener
          : short
            ? `${opener} ${detail}`.trim()
            : [opener, star === 5 ? detail : niggle, star === 5 ? "" : detail, closer].filter(Boolean).join(" ");

      if (!seen.has(body)) {
        seen.add(body);
        return body;
      }
    }
    return `${pick(openers, index)} ${pick(notes, index)}`.trim();
  };

  const items = stars.map((star, index) => {
    const [name, place] = pick(REVIEWERS, index * 3 + listing.id);
    const monthsAgo = 1 + Math.floor(random() * 25);
    const when = new Date();
    when.setMonth(when.getMonth() - monthsAgo);

    const body = compose(star, index, index % 4 === 3);

    return {
      name,
      place,
      initial: name.charAt(0),
      tenure: `${1 + ((index * 3 + listing.id) % 11)} years on Roben`,
      star,
      date: `${MONTHS[when.getMonth()]} ${when.getFullYear()}`,
      sortKey: when.getTime(),
      length: pick(STAY_LENGTHS, index + listing.id),
      body: fill(body),
    };
  });

  return { count, average: target, counts, items };
}

/* ---------------------------------------------------------------------------
 * Category scores
 *
 * Offsets around the real score. They sum to zero, so the six columns average
 * to the headline number; the per-listing jitter keeps two properties with the
 * same score from showing six identical columns.
 * ------------------------------------------------------------------------- */

const CATEGORIES = [
  ["Cleanliness", 0.05, "M9 3h6l1 4H8zM12 7v5M9.5 12h5l.5 9h-6z"],
  ["Accuracy", 0.09, "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M8.5 12.5l2.5 2.5 4.5-5"],
  ["Check-in", 0.13, "M14.5 4a5.5 5.5 0 1 1-4.9 8L4 17.6V20h3l1-1h2l1-1.5h2l1.4-1.4"],
  ["Communication", 0.17, "M4 5h16v11H9l-5 4z"],
  ["Location", -0.06, "M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11M12 8.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5"],
  ["Value", -0.38, "M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9zM8 8h.01"],
];

export function buildCategories(listing) {
  const base = rating(listing);
  return CATEGORIES.map(([label, offset, icon], index) => {
    const jitter = (((listing.id * (index + 3)) % 7) - 3) / 100; // -0.03 .. +0.03
    return { label, icon, value: Math.max(3.5, Math.min(5, base + offset + jitter)) };
  });
}

/**
 * "Guests mention" chips. Built from the listing's REAL amenity codes, so a
 * property without a kitchen never gets a kitchen chip; only the counts are
 * generated.
 */
const TOPIC_LABELS = {
  wifi: "Fast wifi",
  kitchen: "Kitchen",
  parking: "Parking",
  pool: "Pool",
  aircon: "Air conditioning",
  fireplace: "Fireplace",
  terrace: "Terrace",
  garden: "Garden",
  workspace: "Workspace",
  coffee_machine: "Coffee",
  family_rooms: "Good for families",
  pet_friendly: "Pet friendly",
  elevator: "Lift access",
  bathtub: "Bathroom",
  lake_view: "The view",
  sea_view: "The view",
  city_view: "The view",
  mountain_view: "The view",
};

export function buildTopics(listing, reviewCount) {
  const random = seeded(listing.id * 31);
  const seen = new Set();
  const topics = [
    { label: "Location", weight: 0.72 },
    { label: "Getting around", weight: 0.44 },
    { label: "Cleanliness", weight: 0.61 },
  ];

  listing.amenities.forEach((code) => {
    const label = TOPIC_LABELS[code];
    if (!label || seen.has(label)) return;
    seen.add(label);
    topics.push({ label, weight: 0.2 + random() * 0.4 });
  });

  return topics.slice(0, 9).map((topic) => ({ label: topic.label, count: Math.max(6, Math.round(reviewCount * topic.weight)) }));
}

/* ---------------------------------------------------------------------------
 * Host
 * ------------------------------------------------------------------------- */

const HOST_NAMES = {
  FR: ["Amélie", "Baptiste"],
  DE: ["Jonas", "Katrin"],
  IT: ["Marta", "Elio"],
  ES: ["Núria", "Íker"],
  CH: ["Andrin", "Seraina"],
  ID: ["Ayu", "Bagus"],
  US: ["Ellery", "Marcus"],
};

export function buildHost(listing) {
  const names = HOST_NAMES[listing.countryCode] || ["Robin", "Alex"];
  const firstName = names[listing.id % names.length];
  const years = 4 + (listing.id % 9);
  const responseRate = 96 + (listing.id % 5);
  return {
    firstName,
    initial: firstName.charAt(0),
    years,
    responseRate,
    responseTime: listing.id % 2 ? "within an hour" : "within a few hours",
    superhost: rating(listing) >= 4.4,
    bio: `${firstName} has hosted in ${listing.city} for ${years} years and lives a short walk away. Happy to point you at the places locals actually go, and equally happy to leave you to it.`,
  };
}

/* ---------------------------------------------------------------------------
 * Sleeping arrangements
 *
 * Derived from the real `room_type` string, which is all Selldone stores.
 * There is no bed inventory to read.
 * ------------------------------------------------------------------------- */

const BED_LAYOUTS = {
  studio: [["Studio room", "1 queen bed"]],
  loft: [["Bedroom", "1 queen bed"], ["Mezzanine", "1 double bed"]],
  apartment: [["Bedroom 1", "1 double bed"], ["Bedroom 2", "2 single beds"]],
  villa: [["Bedroom 1", "1 king bed"], ["Bedroom 2", "1 queen bed"], ["Bedroom 3", "2 single beds"]],
  cabin: [["Bedroom", "1 queen bed"], ["Loft space", "2 single beds"]],
  cottage: [["Bedroom 1", "1 double bed"], ["Bedroom 2", "2 single beds"]],
  suite: [["Bedroom", "1 king bed"], ["Living room", "1 sofa bed"]],
  bungalow: [["Bedroom", "1 king bed"], ["Veranda room", "1 daybed"]],
};

export function buildBeds(listing) {
  const layout = BED_LAYOUTS[listing.roomType.toLowerCase()] || [["Bedroom", "1 double bed"]];
  /* No photograph is attached to a room: Selldone's media has no room tagging,
     so there is no way to know which of the six images is a bedroom. The cards
     use an illustrated bed instead (see ui.js `bedIcon`). */
  return layout.map(([name, beds]) => ({ name, beds }));
}

export function guestCapacity(listing) {
  return buildBeds(listing).reduce((total, room) => total + (/king|queen|double/.test(room.beds) ? 2 : /2 single/.test(room.beds) ? 2 : 1), 0);
}

/* ---------------------------------------------------------------------------
 * About this space
 *
 * The first paragraph is the listing's REAL description. What follows is
 * assembled from real fields — room type, bed layout, amenity codes, star
 * class, address — rather than invented facts about the property.
 * ------------------------------------------------------------------------- */

export function buildAbout(listing, amenityLabel) {
  const beds = buildBeds(listing);

  /* Only the first character is lowered, not the whole joined string: the
     labels carry their own casing and `.toLowerCase()` across the lot turned
     "Flat-screen TV" into "flat-screen tv". */
  const labels = listing.amenities.slice(0, 6).map(amenityLabel).join(", ");
  const highlights = labels.charAt(0).toLowerCase() + labels.slice(1);
  const paragraphs = [listing.description];

  paragraphs.push(
    `The space\n${beds.length === 1 ? "A single open room" : `${beds.length} separate sleeping areas`} sleeping up to ${guestCapacity(listing)}: ${beds
      .map((room) => `${room.name.toLowerCase()} with ${room.beds}`)
      .join(", ")}. Among the ${listing.amenities.length} things provided are ${highlights}.`,
  );

  if (listing.address) {
    /* Most stored addresses already end with the city ("6 Seefeldstrasse, 8008
       Zurich"), which made the sentence read "... 8008 Zurich, in Zurich". */
    const hasCity = listing.city && listing.address.toLowerCase().includes(listing.city.toLowerCase());
    const where = hasCity ? listing.address : `${listing.address}, in ${listing.city}`;
    paragraphs.push(`Getting here\nThe ${listing.roomType.toLowerCase()} sits at ${where}. The exact door number comes through once a booking is confirmed.`);
  }

  const stars = Number(listing.attributes.star_class);
  if (stars) paragraphs.push(`Classification\nRegistered locally as a ${stars}-star property.`);

  return paragraphs;
}

/* ---------------------------------------------------------------------------
 * Neighbourhood + policies
 * ------------------------------------------------------------------------- */

export function buildNeighbourhood(listing) {
  const has = (code) => listing.amenities.includes(code);
  if (has("sea_view")) return `A quiet stretch of coast within walking distance of the water, with the busier part of ${listing.city} a short ride away.`;
  if (has("lake_view")) return `A calm residential pocket by the water, close enough to walk into ${listing.city} when you want to and far enough to sleep well.`;
  if (has("mountain_view")) return `Set above the town, with trailheads close by and the centre of ${listing.city} a few minutes down the hill.`;
  return `A well-connected part of ${listing.city} — shops and food within a few streets, and the main sights close enough to reach on foot or in one short hop.`;
}

export function buildThingsToKnow(listing, checkIn) {
  const free = new Date(checkIn);
  free.setDate(free.getDate() - 5);
  const pets = listing.amenities.includes("pet_friendly");
  const smoking = listing.amenities.includes("non_smoking");

  return [
    {
      title: "Cancellation",
      lines: [
        `Free cancellation before ${free.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`,
        "Cancel within 48 hours of booking for a full refund.",
        "After that, the first night is non-refundable.",
      ],
    },
    {
      title: "House rules",
      lines: [
        "Check in after 3:00 pm, check out by 11:00 am.",
        `${guestCapacity(listing)} guests maximum.`,
        pets ? "Pets are welcome." : "No pets, please.",
        smoking ? "No smoking anywhere on the property." : "No smoking indoors.",
      ],
    },
    {
      title: "Safety",
      lines: ["Smoke alarm fitted.", "Carbon monoxide alarm fitted.", "No cameras anywhere inside the property.", "Ground-floor windows are not fitted with guards."],
    },
  ];
}
