# Incident reports

Root-cause analyses of real incidents in this codebase. Each follows the same
shape:
- symptom, impact and detection;
- root cause, fix and prevention;
- a timeline of observe → isolate → diagnose → resolve → prevent.

Each one ends in a change that stops it happening again, not just a fix for
the moment.

---

## NUV-INC-01 · Duplicate cart lines for products without variants

| | |
|---|---|
| **Symptom** | The same product could appear twice as separate lines in one cart. |
| **Impact** | Confusing carts and wrong quantities at checkout; only products without variants. |
| **Root cause** | In PostgreSQL `NULL ≠ NULL`. The unique index on `(cart, product, variant)` treated two `NULL` variant ids as different, so both rows were accepted. |
| **Fix** | A hand-written unique expression index on `COALESCE("variantId", '')`, and a find-then-write path that returns a readable 409. |
| **Prevention** | The e2e suite applies migrations with `migrate deploy` (never `db push`), so tests run against the exact production schema, hand-written indexes included. |

## NUV-INC-02 · Store empty, every catalogue request failing, after a release

| | |
|---|---|
| **Symptom** | "The page is empty, and backend errors too." The home page rendered with no products. |
| **Impact** | Whole storefront: no products, no categories, so no sales. |
| **Detection** | Customer report; the API log showed `500` on `/markets` and `/products`. |
| **Root cause** | New code was running against a database three migrations behind. Queries named columns and a table (`Market`) that didn't exist yet. `prisma migrate status` listed the three as unapplied. |
| **Fix** | `prisma migrate deploy` against the hosted database (the migrations only add), then the demo data was loaded. |
| **Prevention** | Migrations are a release step, run before the new code takes traffic. The runbook *The store is empty after a deploy* starts with `migrate status`. |

Timeline:

| Step | Note |
|---|---|
| Observe | Empty pages; 500s on the catalogue endpoints. |
| Isolate | `/health` returned 200: the API was up and only database reads failed. |
| Diagnose | `prisma migrate status`: 3 migrations not applied on the hosted database. |
| Resolve | Applied the migrations, loaded the data, cleared stale cache entries. |
| Prevent | Release checklist and runbook entry. |

A second lesson came from the same incident. Seeding the hosted database
directly overran the seed's own 10-minute transaction, because every query was
a network round trip, and it rolled back cleanly. The re-seed now runs locally
and bulk-copies in one transaction (`npm run db:seed:remote`), in about 30
seconds.

## NUV-INC-03 · Product and category pages fail until reloaded

| | |
|---|---|
| **Symptom** | "When you click a product or category it doesn't load well sometimes, until you do it again." |
| **Impact** | Intermittent errors on any page, worse on busy pages; every user on a slow link to the database. |
| **Detection** | Customer report; the API log showed `ETIMEDOUT` errors, all about **760ms** in. |
| **Root cause** | The hosted database's name resolves to six addresses. Node tries them in turn but gives each only **250ms**; on a slow network a new connection couldn't finish in time. A retry worked because by then a connection already existed. |
| **Fix** | Each connection attempt gets 3 seconds (`DATABASE_CONNECT_ATTEMPT_MS`). A smaller pool with keep-alive (`DATABASE_POOL_SIZE=8`) avoids opening many TLS connections at once. The web app retries a failed **read** once; never a write, which could apply twice. |
| **Prevention** | Error logs now carry the database error code and the driver's reason, so this class of fault is visible in one line. |

Timeline:

| Step | Note |
|---|---|
| Observe | Errors on first click, fine on retry. |
| Isolate | Only on new connections; the same requests succeeded on warm connections. |
| Diagnose | The identical ~760ms on every failure pointed at a timer, not the network: 3 × 250ms address attempts. Confirmed with a test: 10/12 connects succeeded at 250ms per attempt, 12/12 at 3000ms. |
| Resolve | Longer connection attempts, smaller pool, one retry on reads. |
| Prevent | Error code and driver reason in the logs; a runbook entry. |

## NUV-INC-04 · Part of the cart drawer appears under the page

| | |
|---|---|
| **Symptom** | "If I click the cart, part of it appears under the page." |
| **Impact** | The cart and mobile menu were partly hidden on every page; customers couldn't reach Checkout from the drawer. |
| **Root cause** | The drawer was rendered inside the sticky header. The header's blur effect (`backdrop-filter`) makes it the *containing block* for fixed-position children, so the "full-height" drawer was sized to the 140px header. |
| **Fix** | The drawer, mobile menu and mobile search now render through a React portal at the end of `<body>`. |
| **Prevention** | Overlays are always portalled; the reason is commented in `components/portal.tsx`. |

## NUV-INC-05 · Users signed out when two requests refreshed at once

Found by an automated test before any customer hit it.

| | |
|---|---|
| **Symptom** | Two refreshes with the same token, a fraction of a second apart, both returned `409 Conflict`. |
| **Impact** | (Prevented.) Any page that refreshed twice within a second would have failed, and the user would have been signed out. |
| **Root cause** | Refresh tokens contained only the user id and second-precision timestamps, so two minted in the same second were byte-identical. Their hashes collided on a unique index. |
| **Fix** | Every refresh token carries a random `jti`. |
| **Prevention** | The e2e test that found it stays in the suite (`refresh token grace window`). |
