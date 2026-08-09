# Roben

A second storefront design over **the same Selldone shop** that powers
[Lodera](../Booking-Shop-Claude) — shop `15405` ("booking"). Same eight
listings, same photography, same prices, same guest scores. Nothing is
duplicated, seeded or mocked: both storefronts read the one live catalogue.

The point is the contrast. Lodera is dense and information-first — black and
yellow, Inter, tabular. Roben is photo-first — warm neutrals, one terracotta
accent, Fraunces over DM Sans, large rounded imagery and a lot of air. Two
products, one backend.

## Pages

| Page | File | What it shows |
| --- | --- | --- |
| Explore | `public/index.html` | Category strip built from the shop's real room types, plus a responsive grid of all 8 stays with per-card photo carousels |
| Stay | `public/stay.html?id=97` | Photo mosaic with a full-screen lightbox; lede and host row; highlights; "About this space" with a modal; "Where you'll sleep"; amenities; a two-month calendar; the full reviews experience (score header, category breakdown, distribution, topic chips, review grid, and a modal with search and sort); a Leaflet map on the listing's real coordinates; "Meet your host"; "Things to know"; and a sticky booking widget |

Both are responsive at 375 / 768 / 1024 / 1440.

There is no checkout, no filter sidebar, no map and no dashboard. That is
deliberate — this is a two-page design demonstration, not a second full build.

## Running it

```bash
npm run dev
```

Serves `public/` on <http://127.0.0.1:3002> with no dependencies and no build
step. Port 3002 because 3000 and 3001 belong to other projects on this machine.
The server is owned by the developer, not by tooling.

## Data

Everything comes browser-direct from the public Storefront XAPI, unauthenticated
and read-only:

```
GET https://xapi.selldone.com/shops/@booking-RCd9nM3L/listing/items?category_id=148&media_limit=3
GET https://xapi.selldone.com/shops/@booking-RCd9nM3L/listing/items/{id}
GET https://xapi.selldone.com/shops/@booking-RCd9nM3L/exchange/rates
```

Notes worth carrying forward:

- **`media_limit` is capped at 3.** Above that the API returns 422, which is
  why the grid cards carousel through three photos while the stay page (single
  item endpoint) has all six.
- **Responses have been observed from ~1s to ~26s.** Every fetch has a 40s
  timeout, a skeleton, and a retry button. Nothing assumes a fast answer.
- **Prices convert through the shop's own exchange rate table.** The listings
  are natively priced in EUR, USD and CHF; the display currency is EUR (the
  most common native currency of the eight, so the fewest conversions). The
  stored table is sparse, so conversion tries the direct rate, then the
  inverse, then a pivot through USD.
- **The images live on the Selldone CDN** but `media.url` is null; the
  underscore-joined `media.path` maps to a CDN path by turning each underscore
  into a slash.

### What Selldone does not have

Selldone has no review entity, no host, no room or bed inventory, no
availability calendar, no tax or fee engine, and no policy model for a listing.
Where this storefront shows those things, it generates them in the browser from
the listing's real data — deterministically, seeded from the listing id, and
never written back to the shop.

**All of it lives in one module, [`public/generated.js`](public/generated.js),
and is documented in [SELLDONE-GAPS.md](SELLDONE-GAPS.md).** Read that before
assuming any number on the stay page came from the platform.

The short version: the review prose, reviewer identities, category scores, host
profile, bed layout and policy lines are generated. Anchored to real data
wherever possible — the review set averages to *exactly* the listing's stored
`guest_score / 2`, and the topic chips come from its real amenity codes. The
consequences of the missing models are shown rather than papered over: the
calendar is display-only, and the price breakdown has two lines because there
are no real fees to put in a third.

## Screenshots

Cards carry `data-listing-id` and the stay page sets `data-stay-loaded`. The
loading skeleton uses `.sk-card`, deliberately *not* the real `.rb-card` class —
so an automated screenshot that waits on a data-bearing selector cannot
accidentally capture the skeleton.

## Deployment

Cloudflare via the GitHub App integration, same pattern as Lodera:

- Build command: *(none)*
- Build output directory: `public`

The domain (`roben.selldone.shop`) is wired on the Cloudflare side after the
first push.
