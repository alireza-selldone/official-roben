# Roben — project instructions

Roben is a second storefront design over the **same** Selldone shop that powers
the Lodera project (`D:\Booking-Shop-Claude`). Same shop, same 8 listings, same
images and prices — deliberately different product design. It exists to show a
prospective client that one Selldone shop can back radically different
storefronts.

## ⚠ SELLDONE: VERIFY THE BOUND SHOP, AND NEVER WRITE

**This is a hard stop, not a preference.**

The Selldone MCP connector's shop selection is **global, not per-conversation**.
Switching it in one project's tab switches it in every other tab. Two shops are
in play on this account:

| Shop | id | Project |
| --- | --- | --- |
| `booking-RCd9nM3L` ("booking") | **15405** | **this repository** — Roben — and Lodera |
| `autumn-enchanted-jewelry` | 15030 | a separate, unrelated project |

No MCP tool accepts `shop_id` as a parameter — every one resolves it from the
connection. There is no per-call override. A write made with the wrong shop
selected **succeeds silently against the wrong shop's live data**.

### The rule

1. **Before any MCP call at all** — not only before a write — call
   `selldone_shop_get_my_info` and compare `shop.id` against the id in
   `.selldone-shop` at the repo root (currently `15405`).
2. **On a mismatch: STOP.** Say which shop is bound, which is expected, and ask
   for the connector to be switched. Do not proceed, do not work around it.
3. **This repository is READ-ONLY against Selldone.** Never create, update or
   delete anything in shop 15405 from here — not products, listings, media,
   attributes or settings. Lodera owns that data and depends on it being
   exactly as it is. If a task seems to require a write, stop and ask.
4. **If you are ever uncertain which shop is bound, stop and ask.** Read-only
   calls are free, so there is never a reason to be uncertain rather than check.

### Reads do not need MCP

Everything this storefront renders comes browser-direct from the **public**
Storefront XAPI (`https://xapi.selldone.com`), unauthenticated:

```
GET /shops/@booking-RCd9nM3L/listing/items?category_id=148&media_limit=3
GET /shops/@booking-RCd9nM3L/listing/items/{id}
GET /shops/@booking-RCd9nM3L/exchange/rates
```

`media_limit` is capped at 3 by the API; the single-item endpoint returns all
media (6 per listing). Responses have been observed anywhere from ~1s to 26s —
every fetch must have a real loading state and a retry, never an assumption of
speed.

## Dev server

Port **3002** (3000 and 3001 belong to other projects). The server is owned by
the user and runs in their own PowerShell window. **Never start or restart it.**
When it needs to be up, stop and say so.

```
npm run dev      # user runs this, not you
```

## Scope

Two pages, on purpose: the explore grid (`public/index.html`) and the stay
detail page (`public/stay.html`). No checkout, no filters sidebar, no map, no
vendor dashboard — those live in Lodera. Do not port features across; the
contrast between the two storefronts *is* the deliverable.

## Screenshots

Cards carry `data-listing-id`; the loading skeleton deliberately uses
`.sk-card`, a different class from the real `.rb-card`, so an automated
screenshot that waits on a data-bearing selector cannot capture the skeleton.
Wait on `[data-listing-id]` (explore) or `[data-stay-loaded]` (detail).

## Copy

All wording is original. The layout grammar is a familiar travel-marketplace
pattern; the words are not copied from anyone.
