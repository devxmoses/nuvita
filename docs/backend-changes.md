# Backend changes for the web client

This is the record of every change made to the Nest API (`apps/api`) while
building the web client. Each section matches one commit. It says what
changed, why, and where to look. Read it alongside `git log`; the commit
messages carry the same reasoning in shorter form.

**Starting point:** 499 unit tests and 96 e2e tests.
**End point:** 584 unit tests and 107 e2e tests, all passing.

---

## Contents

1. [Rate limiting behind the web server](#1-rate-limiting-behind-the-web-server)
2. [Socket origins](#2-socket-origins)
3. [Local development stack](#3-local-development-stack)
4. [Refresh-token grace window](#4-refresh-token-grace-window)
5. [The storefront catalogue](#5-the-storefront-catalogue)
6. [Storefront reads](#6-storefront-reads)
7. [The checkout quote](#7-the-checkout-quote)
8. [Payments without a webhook, and demo mode](#8-payments-without-a-webhook-and-demo-mode)
9. [Dashboards](#9-dashboards)
10. [The demo seed](#10-the-demo-seed)
11. [Commission, statements and payouts](#11-commission-statements-and-payouts)
12. [Vendor logos](#12-vendor-logos)
13. [Orphaned object cleanup](#13-orphaned-object-cleanup)
14. [Sentry](#14-sentry)
15. [New e2e tests, and the bug they found](#15-new-e2e-tests-and-the-bug-they-found)
16. [Migrations and environment variables](#16-migrations-and-environment-variables)
17. [Deploying these changes](#17-deploying-these-changes)

---

## 1. Rate limiting behind the web server

**Commit:** `throttle by forwarded client ip when the internal secret matches`

**Problem.** The web app is a backend-for-frontend (BFF): browsers call the
Next.js server, and the Next.js server calls the API. The API sees every
request coming from one address, the web server's. `ThrottlerGuard` counts
requests per `req.ip`, so all visitors would share one bucket. The login limit
of 5 per minute would apply to the whole site.

**Change.** `src/common/guards/client-ip-throttler.guard.ts` extends
`ThrottlerGuard` and overrides only `getTracker`.

- The web server sends the visitor's IP in `x-client-ip`, plus a shared secret
  in `x-internal-secret`.
- The guard uses the forwarded IP only when the secret matches
  `INTERNAL_API_SECRET`. It compares with `timingSafeEqual`, so response time
  doesn't leak how much of a guess was right.
- Anyone else (browsers, curl, the future mobile app) is still counted by
  `req.ip`. An attacker therefore can't send a fake `x-client-ip` to get a
  fresh bucket on every login attempt.
- Forwarded IPv6 addresses are grouped by `/64`, the same as the library's
  default tracker.

It's registered as the global `APP_GUARD` in `app.module.ts`. Limits,
`@Throttle` and `@SkipThrottle` are unchanged.

**Tests:** `client-ip-throttler.guard.spec.ts` (9 tests).

## 2. Socket origins

**Commit:** `restrict notification socket origins to WEB_ORIGIN`

The notifications gateway allowed `cors: { origin: true }`, which echoes back
any origin. Origins are now checked by `isSocketOriginAllowed()` in
`notifications.gateway.ts`:

| Situation | Result |
|---|---|
| Origin is listed in `WEB_ORIGIN` (comma-separated) | allowed |
| No `Origin` header (mobile app, server, tests) | allowed; the access token still authenticates |
| `WEB_ORIGIN` unset, not production | allowed |
| `WEB_ORIGIN` unset, `NODE_ENV=production` | refused, so a forgotten variable fails closed |

The check runs per handshake, inside an origin *function*. The decorator itself
is evaluated at import time, before `ConfigModule` has loaded `.env`, so it
can't read the variable directly.

## 3. Local development stack

**Commit:** `add a local dev stack: postgres, redis and s3-compatible storage`

`docker-compose.yml` at the repo root runs Postgres 16 (5432), Redis 7 (6379)
and SeaweedFS as S3-compatible storage (9000). MinIO no longer publishes
community images, which is why SeaweedFS is used.

The point is that migrations and seeds can run locally without touching the
hosted Neon database. The e2e stack (`apps/api/docker-compose.test.yml`, ports
55432/56379) is separate.

## 4. Refresh-token grace window

**Commit:** `allow a 10 second grace window for refresh token reuse`

**Problem.** Refresh tokens rotate, and reusing one signs the user out
everywhere, which is correct theft detection. But a browser page fires several
requests at once. When the access cookie has just expired, two of them can
present the same refresh token. The second to arrive looked like theft.

**Change.**

- `RefreshToken.revokedAt` is set when a token is exchanged, instead of the row
  being deleted.
- Presenting an exchanged token within `REFRESH_REUSE_GRACE_MS` (10 seconds)
  returns a fresh pair. After that it still counts as reuse and revokes every
  session.
- The conditional update (`where: { id, revokedAt: null }`) means only one
  request flips the row. The loser of that race is by definition inside the
  window, so it's served too.
- Each login sweeps the user's own expired rows, and rows exchanged more than a
  minute ago.

**Migration:** `20261210104636_refresh_token_reuse_grace` adds a `revokedAt`
column and an index on `userId`.

See [section 15](#15-new-e2e-tests-and-the-bug-they-found) for a follow-up fix
the e2e tests uncovered.

## 5. The storefront catalogue

**Commit:** `model the storefront catalogue: markets, category facets and product merchandising`

The storefront prototype (`nva/`) organises the shop as **4 markets → 12
categories → subcategories**, with contextual filters per category (Dietary,
Life stage, Bird type…). The API now models that without dropping the README's
"audience is a facet, not a category" design:

- **`Market`** (new model) is merchandising only: the top navigation row. It
  groups top-level categories. It says nothing about what a product *is*
  (category) or who it's *for* (segments, species).
- **`Category`** gains:
  - `marketId`, `description`, `imageUrl`, `position`
  - `featured`: promoted to the navigation row, like Poultry and Fishery
  - `filters`: JSON of `{ key, label, options[] }`

  Subcategories inherit their parent's filters.
- **`Product`** gains:
  - `brand`, `compareAtPrice` (the struck-through price), `unit`
  - `kind`: a `ProductKind` enum that picks the product-page template
  - `badges`
  - `attributes`: JSON facet values matching the category filters
  - `details`: JSON of kind-specific sections such as nutrition, guaranteed
    analysis, dosage, withdrawal periods and specs
  - `requiresPrescription`, `coldChain`
  - `ratingAvg`, `ratingCount`, `soldCount`

**Endpoints**

| Endpoint | What it does |
|---|---|
| `GET /markets` | The whole navigation tree in one cached read |
| `GET /markets/:slug` | One market and its categories |
| `POST/PATCH/DELETE /markets[/:id]` | Admin |
| `GET /categories/by-slug/:slug` | Breadcrumbs, children, siblings, effective filters |
| `GET /products/facets` | Sidebar counts: brands, attribute values, price range |
| `GET /products/:id/related` | Same category or vendor, best sellers first |

**New `GET /products` parameters:**

- `market` and `category`: slugs, and each includes the whole subtree
- `attrs=key:value`: values of one key are ORed, different keys are ANDed
- `brands`, `ids`, `kind`, `minPrice`, `maxPrice`, `minRating`
- `inStock`: a product counts as in stock when any of its active variants is
- `deals`
- `sortBy` also accepts `ratingAvg` and `soldCount`

**What else changed in the reads**

- Listings return what a card needs: vendor, category, first image with a
  resolved URL, and active variants. Detail sections are omitted.
- The product page read returns breadcrumbs back to the market, all images,
  variants and species.
- Product writes validate that `attributes` is an object of string lists and
  that `compareAtPrice` is above `price`. Both are checked against the values
  in force after a PATCH.
- `ProductImage.key` may now hold an absolute URL, for imported catalogue
  photos. `StorageService.displayUrl` serves it as-is, never signs it, and never
  deletes it from the bucket. Read paths use `displayUrl`, which returns `null`
  instead of throwing when no bucket is configured, so one image can't fail a
  whole page.

**Migration:** `20261210104924_catalogue_merchandising`.

## 6. Storefront reads

**Commit:** `add storefront reads: vendor pages, users/me, rating aggregates, sold counts`

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /vendors/by-slug/:slug` | public | Storefront: vendor, stats (products, rating, units sold), delivery areas. A 404 when unapproved. |
| `GET /vendors/mine` | signed in | The vendor portal's storefront switcher |
| `GET /vendors/all` | admin | Every vendor with owner and counts |
| `GET /vendors/:id/products` | owner/admin | The whole catalogue, inactive products included |
| `GET /users/me` | signed in | The current account |
| `GET /reviews/pending` | signed in | Delivered products the buyer hasn't reviewed yet |

Vendors gain `tagline`, `city`, `coverImageUrl` and `brandColor`.

`Product.ratingAvg` and `ratingCount` are a cache of the `Review` rows. They're
rebuilt from the rows on every review write rather than nudged incrementally, so
they can't drift. Reviews are listed with a public author name ("Jordan E."),
never the full name or email.

`soldCount` is incremented inside the checkout transaction and decremented on
cancellation, so a rolled-back checkout never counts.

## 7. The checkout quote

**Commit:** `add a checkout quote: the cart split per vendor and priced against an address`

`GET /cart/quote?addressId=` splits the cart into one group per vendor and
prices delivery for each group with **the same resolver checkout uses**. It
falls back to the default address when none is given.

Each group reports:
- `deliverable`: `false` when the vendor doesn't deliver to that address
- `problems`: lines that are unavailable or short on stock

The quote also returns `canCheckout`. These conditions are reported rather than
thrown, so the page can say exactly which shipment is the problem. The quote is
a preview only: `POST /orders` still recomputes everything inside its
transaction.

`GET /cart` now includes each line's vendor and thumbnail for the cart drawer.

## 8. Payments without a webhook, and demo mode

**Commit:** `let checkout finish without a webhook, and add a demo payment mode`

- `POST /payments/:orderId/sync`: after Stripe.js confirms the card, the
  browser asks the API to read the PaymentIntent from Stripe. The result is
  recorded with the **same** function the webhook uses (`recordSucceeded`).
  The webhook stays the authority; sync only closes the gap when the webhook
  lags or, on a laptop, never arrives.
- `PAYMENTS_MODE=demo` enables `POST /payments/:orderId/demo-confirm`. It pays
  a pending order without a card, so the store can be shown end to end without
  Stripe keys. It's **refused whenever `NODE_ENV=production`**, whatever the
  variable says.
- `GET /payments/config` tells the web app which mode is active: `stripe`,
  `demo` or `disabled`.
- A missing `STRIPE_SECRET_KEY` no longer breaks startup; payment endpoints
  answer 400 instead.

## 9. Dashboards

**Commit:** `add dashboard reads for vendors and admins`

| Endpoint | What it returns |
|---|---|
| `GET /vendors/:id/stats` (owner/admin) | 30-day revenue series, totals, average order, rating, pipeline by status, top products, low stock across products and variants |
| `GET /admin/overview` | 30-day collected revenue series, pending vendor and species queues, newest orders, new users |
| `GET /admin/orders?status=&page=` | Every order, paginated |

The daily series come from one `GROUP BY date_trunc('day', …)` query.
`common/utils/daily-series.ts` fills the empty days, so charts never draw a
straight line across days with no sales.

## 10. The demo seed

**Commit:** `seed a complete demo marketplace from the storefront prototype`

`prisma/seed-data/catalog.json` is the prototype's catalogue converted to the
API's model: 4 markets, 12 categories with subcategories and filters, 11
vendors with city-level delivery zones, and 56 products with variants, photos
and kind-specific details.

On an **empty** database, `prisma/seed.ts` also creates:
- demo accounts, all with the password `nuvita-demo`
- about two months of multi-vendor order history
- about 200 verified-purchase reviews
- Jordan's four-vendor cart, which reproduces the prototype tour: Ridgeway
  doesn't deliver to Oakland until the Ranch address is chosen
- notifications, and one pending species suggestion

How the seed behaves:
- **Deterministic:** a seeded random generator, so every run produces the same
  history.
- **Atomic:** one transaction, so a failure leaves nothing behind.
- **Safe to repeat:** it skips when a catalogue already exists.
- **Production-aware:** it skips the demo in production unless
  `SEED_DEMO=true`.

It also fixed the old species seed, which named Camel and Donkey `'Horse'` and
broke on the unique name.

| Account | Role |
|---|---|
| `jordan@nuvita.test` | Customer, with order history, addresses and a cart |
| `ridgeway@nuvita.test` (and every `<vendor>@nuvita.test`) | Vendor |
| `admin@nuvita.test` | Admin |

## 11. Commission, statements and payouts

**Commits:**
- `add platform commission, vendor statements and Stripe Connect payouts`
- `use Stripe Accounts v2 for vendor Connect onboarding`

This completes the roadmap's "Then: payouts" section. The full design is in
`docs/roadmap-completion.md`. In short:

- **Settlement.** When a vendor order becomes `DELIVERED`, the domain-event
  listener calls `PayoutsService.settle`, after the commit. It fixes:
  - the commission on the **items only**, at the vendor's `commissionRate` or
    `PLATFORM_COMMISSION_RATE` (default 0.12);
  - the payout, which is items minus commission plus the delivery fee.

  It's idempotent: a conditional update only matches an unsettled order.
- **Transfer.** A BullMQ job on the `payouts` queue calls
  `stripe.transfers.create` with an idempotency key and a per-order transfer
  group. Vendors without a ready Connect account keep their payouts `PENDING`
  ("held"). Exhausted retries mark the payout `FAILED`.
- **Onboarding** uses **Stripe Accounts v2**: Stripe now refuses v1 account
  creation for new Connect integrations. Each vendor is a "recipient" with the
  `stripe_transfers` capability, and onboarding is a Stripe-hosted account
  link. Payouts are released automatically when the account becomes able to
  receive transfers.

**Endpoints**

| Endpoint | Access |
|---|---|
| `GET /vendors/:id/payouts/account` | owner or admin |
| `POST /vendors/:id/payouts/onboarding` | owner or admin |
| `GET /vendors/:id/statements?from=&to=` | owner or admin |
| `GET /admin/payouts` | admin |
| `POST /admin/vendors/:id/payouts/retry` | admin |
| `PATCH /admin/vendors/:id/commission` | admin |

**Migration:** `20261210150000_vendor_payouts`.

## 12. Vendor logos

**Commit:** `add vendor logo upload and keep payout fields out of public vendor reads`

`POST /vendors/:id/logo/presign` → browser `PUT` → `PUT /vendors/:id/logo`
→ `DELETE /vendors/:id/logo`. This reuses the product-image flow:

- the key must have been issued for this vendor;
- the object must exist before the row records it;
- the logo being replaced is deleted.

Vendor reads include a resolved `logoUrl`. The public reads (`GET /vendors/:id`
and the storefront) no longer return `stripeAccountId` or `commissionRate`.

## 13. Orphaned object cleanup

**Commit:** `sweep orphaned objects from the bucket every night`

A BullMQ job scheduler on the new `maintenance` queue runs at 03:30 by default
(`STORAGE_CLEANUP_CRON`). It lists the `products/` and `vendors/` prefixes and
deletes objects that no `ProductImage.key` or `Vendor.logoKey` references.
Objects younger than 24 hours are never touched, because they may be uploads
still between their presign and confirm requests.

`POST /admin/storage/cleanup?dryRun=true` runs it on demand. It's a dry run
unless `dryRun=false`.

## 14. Sentry

**Commit:** `report server errors to Sentry`

`src/instrument.ts` is the first import in `main.ts`. It initialises
`@sentry/nestjs` only when `SENTRY_DSN` is set. The global exception filter
reports 5xx responses, tagged with the request id and the user id. 4xx
responses aren't reported, since they're the client's mistake. Request bodies
aren't sent.

## 15. New e2e tests, and the bug they found

**Commit:** `add e2e tests for cache, notifications and uploads; make refresh tokens unique`

`test/infrastructure.e2e-spec.ts` covers:

- **Cache:** the listing is served from the cache and dropped on write; the
  navigation tree is rebuilt on a category write.
- **Realtime:** a real Socket.IO client receives a status change, and a forged
  token is refused.
- **Uploads:** presign, then refusal before the object exists, then confirm;
  another product's key is refused; the vendor logo flow works.
- **This round's features:** facet filters and counts, the checkout quote,
  payout settlement and statements, and concurrent refreshes.

Storage is faked in memory; everything else is the real app against the
throwaway Postgres and Redis.

**The bug.** Two refresh tokens minted for the same user in the same second
were byte-identical: same `sub`, `iat` and `exp`. Before the grace window that
didn't matter, because the old row was deleted first. With exchanged rows now
kept, the new token's hash collided on the unique index and the API answered
409. That would have hit any page that refreshed twice in one second.

**Fix.** Every refresh token now carries a random `jti`. The unit test still
pins that no role flags are ever put in a refresh token.

## 16. Migrations and environment variables

**New migrations**, in order:

| Migration | What it adds |
|---|---|
| `20261210104636_refresh_token_reuse_grace` | `RefreshToken.revokedAt`, index on `userId` |
| `20261210104924_catalogue_merchandising` | `Market`, category and product merchandising columns, `ProductKind`, vendor storefront columns |
| `20261210150000_vendor_payouts` | Connect, commission and payout columns, `PayoutStatus` |

All are additive: new tables, nullable or defaulted columns, and indexes.

**New variables in `apps/api/.env.example`:**

| Variable | Purpose |
|---|---|
| `INTERNAL_API_SECRET` | Shared with the web app; enables per-visitor rate limiting |
| `WEB_ORIGIN` | Socket origins; Connect onboarding return URLs |
| `PAYMENTS_MODE` | `demo` for card-free checkout (ignored in production) |
| `PLATFORM_COMMISSION_RATE` | Default commission, 0 to 1 |
| `STORAGE_CLEANUP_CRON` | Cleanup schedule |
| `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE` | Error tracking |
| `SEED_DEMO` | Allow the demo seed in production |

## 17. Deploying these changes

Against the hosted database, from `apps/api`:

```bash
npx prisma migrate deploy    # applies the three migrations above
npx prisma db seed           # species always; demo data only on an empty catalogue
```

The demo seed refuses to run in production unless `SEED_DEMO=true`. Set it
deliberately for a showcase environment, and never for the real store.

**Seeding a hosted database:** don't run the seed against it directly. Every
query is a network round trip, and against Neon the seed overran its own
10-minute transaction and rolled back. Use the script instead:

```bash
npm run stack:up
npm run db:seed:remote -- --yes     # target: DATABASE_URL in apps/api/.env
```

`apps/api/scripts/seed-remote.sh` works in four steps:
1. seeds a throwaway local database;
2. applies pending migrations to the target, retrying while Neon wakes up;
3. empties the target and copies the data across in **one transaction**
   (about 30 seconds);
4. drops the throwaway database.

It refuses to run without `--yes`, because it replaces all data in the target.

## 18. Running against a distant hosted database

Pointing the API at Neon from a slow network showed three problems, all fixed:

- **Too many connections at once.** Opening 20 TLS connections to Neon at the
  same moment timed out; 8 never did. The pool is now 8 connections with
  keep-alive (`DATABASE_POOL_SIZE`), and queued queries wait their turn.
- **Prisma's 2-second wait was too short.** In Prisma 7, reads with relations
  run as an internal transaction, which waits at most 2 seconds for a free
  connection. `PrismaService` raises that to 10 seconds (`transactionOptions`).
- **The product listing pinned a connection.** It ran its page and count
  queries inside a transaction. They now run in parallel without one. The
  worst case is a total that's off by one for a moment while a product is being
  created.

The exception filter now logs the Prisma error code and the driver's reason, so
a dropped connection can be told apart from a bad query.
