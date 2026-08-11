# Selldone gaps — what this storefront had to supply itself

Roben reads shop `15405` ("booking") through the public Storefront XAPI,
**read-only**. Nothing in this repository writes to the shop, and none of the
content described below is persisted anywhere: it is generated in the browser,
on every page load, from the listing's real data.

This document exists so nobody later mistakes generated content for platform
data — and so the list of things Selldone would need to add is written down
somewhere other than a code comment.

Following the same policy as the Lodera project, **the pages do not label this
content as sample data.** It is documented here and in
[`public/generated.js`](public/generated.js), which is the single module that
produces all of it.

---

## What is real

Everything below comes from the Selldone listing record and is shown exactly as
stored (prices converted with the shop's own exchange rate table):

| Field | Used for |
| --- | --- |
| `title`, `subtitle`, `description` | Page title, lede, "About this space" first paragraph |
| `media[]` | Mosaic hero, lightbox, card carousels |
| `price`, `currency`, `price_unit` | Card price, booking widget, breakdown |
| `city`, `country_code`, `address` | Lede, highlights, map heading |
| `lat`, `lng` | The map marker — genuine stored coordinates |
| `public_attributes.room_type` | Category strip, "Entire {type} in…", bed layout basis |
| `public_attributes.amenities[]` | Amenities list, topic chips, review detail sentences |
| `public_attributes.star_class` | Star classification highlight |
| `public_attributes.guest_score` | **Every rating on the site**, halved onto a 5-point scale |
| `created_at` | Nothing user-facing any more (see hosts, below) |

---

## Gap 1 — There is no review entity

`reviews_count` is `0` on all 28 listings, and a listing item has no review
sub-resource at all: no author, no body, no date, no per-category score, no
distribution. The only rating the platform stores for a listing is a single
`guest_score` number in `public_attributes`.

**Generated:** the individual reviews — reviewer names and home cities, dates,
tenure, stay length, star ratings and all review prose. Also the six category
scores (Cleanliness, Accuracy, Check-in, Communication, Location, Value), the
1–5 distribution and the "guests mention" counts.

**Anchored to real data:** the review set's mean is *exactly* the listing's
stored `guest_score / 2`. The review count is always a multiple of 20, which
makes `score × count` a whole number, so the headline average, the distribution
bars and the individual stars are the same number rather than three that nearly
agree. The topic chips are built from the listing's real amenity codes — a
property with no kitchen never gets a kitchen chip. All review wording is
original to this project.

**Selldone would need:** a review record under a listing item (author, rating,
body, stay dates, locale), per-category ratings, an aggregate endpoint
returning the distribution, and a topic/keyword rollup.

## Gap 2 — There is no host

`company` is `null` on all 28 listings and there is no host, owner or manager
entity attached to a listing item.

**Generated:** the host's name, years hosting, response rate, response time and
bio. The "Meet your host" card's review count and rating come from the
generated review set above.

**Selldone would need:** a host profile (name, avatar, joined date, bio,
languages), a link from listing to host, and response-rate/response-time
metrics derived from real message threads.

## Gap 3 — There is no room or bed inventory

A listing carries one free-text `room_type` string. There are no rooms, no
beds, no occupancy, and media is not tagged by room.

**Generated:** the "Where you'll sleep" cards — how many sleeping areas a room
type implies and what beds are in them — and the guest capacity used by the
house rules and the guest picker.

**Deliberately not done:** the bed cards show an illustrated bed rather than a
listing photograph. With no room tagging on media there is no way to know which
of the six images is a bedroom, and a kitchen photo captioned "Bedroom" is
worse than no photo at all.

**Selldone would need:** a room entity under a listing (name, bed
configuration, size, max occupancy), and a room reference on each media item.

## Gap 4 — There is no availability model

No calendar, no blocked dates, no minimum stay, no seasonal pricing.

**Consequence, rather than something generated:** the two-month calendar on the
stay page is display-only. It shows the chosen dates and nothing else — no
greyed-out days, because there is nothing to grey out. The booking widget
re-prices when the dates change but cannot tell you whether the range is
actually bookable.

**Selldone would need:** an availability calendar keyed by listing and date
range, with minimum-stay and per-date rate overrides.

## Gap 5 — There is no tax or fee engine

**Consequence:** the price breakdown has exactly two lines — nightly rate ×
nights, and the total. No cleaning fee, no service fee, no "taxes included".
Every one of those would be a number we made up and presented as money.

**Selldone would need:** a fee and tax model on the listing, resolvable for a
given stay and guest count.

## Gap 6 — There are no policies

No cancellation terms, house rules or safety declarations on a listing.

**Generated:** the three "Things to know" columns. The pet and smoking lines
are the exception — those are read from the real `pet_friendly` and
`non_smoking` amenity codes.

**Selldone would need:** a policy set per listing (cancellation window and
refund terms, check-in/check-out times, occupancy and house rules, safety
declarations).

## Gap 7 — Amenities have no taxonomy

Amenities are a flat array of lowercase codes — `wifi`, `coffee_machine`,
`non_smoking` — with no labels, icons, grouping or ordering.

**Supplied by this project:** the label and glyph for each of the 34 codes the
catalogue uses, in [`public/ui.js`](public/ui.js). The count held at 34 as the
shop grew from 8 listings to 28 — the vocabulary was already complete.

**Selldone would need:** an amenity dictionary with display names, categories
and icon keys.

## Gap 8 — Coordinates are city centroids, not street positions

**Partly resolved by the 28-listing catalogue.** The 20 listings added later
carry genuine street positions to five decimal places, and they land where
their addresses say: listing 106 plots at `48.88643, 2.33667`, which is Rue
Lepic in Montmartre, exactly as addressed.

The original 8 still do not. They store four-decimal city centroids: Zurich's
cottage is at `47.3769, 8.5417` — Zürich Hauptbahnhof — while its `address`
reads "6 Seefeldstrasse, 8008 Zurich", about 1.5 km away. So the catalogue is
now split, 20 accurate and 8 approximate, with nothing in the data to
distinguish them beyond the decimal places.

**Deliberately not worked around.** The map shows what the shop stores. Nudging
the pin toward the address, or geocoding the address ourselves, would put a
number on screen that the platform does not hold — and the section already
tells the reader the pin is approximate, which happens to be true twice over.

**Selldone would need:** either geocoding on address entry, or a map picker in
the listing editor, so `lat`/`lng` describe the property rather than the town.

## Gap 9 — A small catalogue cannot exercise catalogue features

Filters, map clustering and pagination cannot be judged against a handful of
rows. Written when the shop held 8; it now holds 28, which paginates and
clusters for real, but is still short of the scale at which these features are
stressed.

**Generated:** a client-side scaling layer, [`public/scale.js`](public/scale.js),
which expands the real listings into a catalogue of up to 200 for
development and demonstration. Each copy derives from a real listing but varies
its title, subtitle, description, coordinates, nightly rate, guest score,
review count and photo order.

**A copy never changes city.** Copies are generated per city, from the listings
already in that city, and the spread comes from round-robining across the
cities rather than from relocating anything. The first version did relocate,
and because a copy keeps its source's photography that put the Barcelona villa
under "Villa in Rome". Even distribution and truthful photography are not in
tension; generating per city gives both.

**Off by default.** Without `?scale=N` in the URL, and with `SCALE_TO` left at
0, the storefront renders exactly the eight real listings, unmodified and in
the same order. The real eight are always returned first and are never mutated.

**Never written to the shop.** The copies exist for the lifetime of the page.
Selldone is read exactly as before — read-only — and no synthetic listing is
persisted anywhere, in this repository or in the shop.

**Deterministic.** Every copy is seeded from its own index rather than from the
requested total, so two loads of the same URL produce an identical catalogue,
and `?scale=200` agrees with `?scale=100` on its first 100 rows. Screenshots
stay comparable between passes and a bug at index 57 stays at index 57.

**Anchored to real data:** copies keep their source's city, country, room type,
amenity codes and photography, jitter around that city's real coordinates, and
price within ±30% of a real nightly rate. Review sets still average to exactly
the listing's guest score.

**Note on Gap 8.** The coordinate jitter scatters copies a few hundred metres
around each city point, which incidentally hides the centroid problem — copies
no longer stack on one pin. That is a side effect, not a fix: the eight real
listings still plot at their city centres, and the underlying data is
unchanged.

**Selldone would need:** nothing, strictly — this is a demo-scale problem, not
a platform gap. It is recorded here because it produces listing-shaped objects
that are not listings, and anyone reading the grid at `?scale=100` deserves to
know which eight are real.

## Gap 10 — Exchange rates move underneath the storefront

The shop's rate table mixes rates a human set (`auto: false`) with rates
Selldone maintains itself (`system: true`). The system ones change without
anybody touching the shop, and since listings are priced in EUR, USD, GBP and
CHF and displayed in EUR, a moved rate moves a displayed price.

**Observed:** three different values for `EUR->CHF` inside a few hours —
`0.9338041601139094`, then `0.9331944680171191`, then `0.934343919244782`.
Lakeside Cottage Zurich is stored as 175 CHF, so its display price went
**€187 → €188 → €187** across those reads. No change in the shop's own data,
and no change in this repository.

**What this means in practice:**

- Converted prices are stable within **one page load** — the rate table is
  fetched once and every figure on the page derives from that snapshot, so
  nothing on screen can disagree with itself.
- They are **not** stable between page loads, let alone between days. The
  drift above happened inside a single afternoon. A screenshot of a converted
  price is not byte-comparable with one taken an hour later, and any test
  asserting an exact converted price will eventually fail for reasons that
  have nothing to do with the code.
- Prices in a listing's own currency (Berlin €110, Rome €135, Paris €120,
  Barcelona €210) are unaffected — there is no conversion to drift.

**The arithmetic invariant is untouched.** The one-rounding-step rule still
holds either side of a rate change: the converted nightly rate is rounded once
on the way in, and the widget multiplies up from that integer. Before the move
it read `€187 × 2 = €374`; after, `€188 × 2 = €376`. Both add up.

**Selldone would need:** nothing to fix — this is currency behaving like
currency. It is recorded so that a future reader comparing screenshots between
passes does not go looking for a bug in the price path.

## Gap 11 — The listing collection pages at 24 and only whispers about it

`GET /listing/items` returns 24 rows by default. It does not error, does not
set a flag, and does not say "page 1 of 2" — the only sign is that `total`
disagrees with `items.length`.

**How it surfaced:** the shop grew from 8 listings to 28 and this storefront
carried on rendering 24 of them, with correct-looking counts derived from the
short array. Everything downstream — the lede, the pager, the map, the
destination spread — was confidently wrong. Nothing failed.

**Two further edges:** `limit` is accepted up to 100; `limit=101` and above are
answered with a **302 to a non-JSON body** rather than a validation error, so
asking for too much fails as a redirect rather than as a message. Past 100
listings a client has to page through `offset`.

**What this project does:** asks for `limit=100` explicitly and compares
`total` against what came back, warning to the console on a mismatch, so the
next time the shop outgrows a page it says so instead of quietly truncating.

**Selldone would need:** a default that does not silently truncate, or at
minimum a `has_more` / `next_offset` in the response and a validation error
instead of a redirect when `limit` is out of range.

## Gap 12 — Occupancy is one number, not a party

A listing carries no occupancy model at all — no maximum guests, no adult or
child limits, no infant or pet policy beyond the `pet_friendly` amenity code.
What capacity the storefront shows is derived from the generated bed layout
(Gap 3), which is itself derived from a free-text `room_type`.

**Presentational:** the WHO field in the search bar breaks guests into Adults,
Children, Infants and Pets, as the reference does. Only `adults + children`
leaves the control — that single number is the `guests` URL parameter and the
only figure anything downstream reads. Infants and pets change the summary
text and nothing else, because there is nothing to change: the shop cannot say
whether a property takes infants, and its only pet signal is one amenity code
that no search field is wired to.

**Selldone would need:** an occupancy block on the listing — maximum guests,
whether children and infants are counted against it, cot availability, and a
pet policy with any limit or fee — so that a guest breakdown could filter
rather than merely describe.

## Gap 13 — `media_limit` is capped at 3

The listing collection endpoint rejects `media_limit` above 3 with a 422, so a
results grid cannot show more than three photos per card without an extra
request per listing. The single-item endpoint returns the full set (6 here).

---

## Determinism

Everything generated is seeded from the listing id, so a property shows the
same reviews, the same host and the same bed layout on every load and in every
screenshot. There is no `Math.random()` in the codebase.
