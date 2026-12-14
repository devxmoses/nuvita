<div align="center">

# Nuvita

### A multi-vendor marketplace for food, beverages, wellness products and equipment — for people, pets and livestock

**Software engineering** and **technical customer support**, in one project

![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?style=flat-square&logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-Payments-635BFF?style=flat-square&logo=stripe&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-Cache%20%2B%20BullMQ-DC382D?style=flat-square&logo=redis&logoColor=white)
![Tests](https://img.shields.io/badge/tests-601%20unit%20%2B%20107%20e2e-success?style=flat-square)
![Support](https://img.shields.io/badge/support-help%20desk%20%C2%B7%20SLAs%20%C2%B7%20runbooks-0E7C66?style=flat-square)

`JWT rotation` · `RBAC` · `Persisted cart` · `Per-vendor fulfilment` · `Delivery zones` · `Stripe webhooks` · `Domain events` · `Redis cache` · `BullMQ email` · `Realtime notifications` · `Presigned uploads` · `Stripe Connect payouts` · `Next.js 16 BFF` · `Swagger`

`Ticket triage` · `Impact × urgency priority` · `P1–P4 response targets` · `Runbooks` · `Escalation` · `Canned replies` · `Root-cause analysis` · `Incident reports` · `System status`

API, web client and support desk are built (✅); what is still ahead is marked 🚧.

</div>

---

## Start here

Nuvita has two halves: the platform itself, and the support that keeps it
working for customers and vendors.

| 🛠️ Software engineering | 🎧 Technical customer support |
|---|---|
| A NestJS API and a Next.js 16 web client for a marketplace where one cart spans many vendors, checkout is one transaction, and vendors are paid through Stripe Connect. | A help desk built into the product, the support policies behind it, and root-cause write-ups of real incidents that customers reported. |
| [Status at a glance](#status-at-a-glance) | **[technical-support/](technical-support/README.md)**: the full support guide |
| [Design notes](#design-notes): the decisions and why | [Incident reports](technical-support/incidents.md): 5 real incidents, symptom → root cause → fix → prevention |
| [Target architecture](#target-architecture) | [Runbooks](technical-support/runbooks.md): customer symptom → checks → fix |
| [API reference](#api-reference) | [Priority and response targets](technical-support/sla-and-priority.md): impact × urgency, P1 1h to P4 72h |
| [Testing](#testing): 601 unit, 107 end-to-end | [Escalation](technical-support/escalation.md): when to escalate, to whom, with what |
| [Backend changes](docs/backend-changes.md) · [Web tutorial](docs/web-tutorial.md) | [Canned replies and house style](technical-support/macros.md) |

**Try both sides** after [Getting started](#getting-started). Every demo account uses the password `nuvita-demo`:

| Sign in as | To see |
|---|---|
| `jordan@nuvita.test` | The customer side: shop, check out, open a support ticket from an order |
| `support@nuvita.test` | The support desk at `/support`: ticket queue, customer and order lookup, system status |
| `ridgeway@nuvita.test` | The vendor portal |
| `admin@nuvita.test` | The admin console, and the support desk |

---

## About

Nuvita is a multi-vendor commerce platform for nutrition and wellness — food,
beverages, supplements and the equipment that goes with them — serving both human
and animal customers across pets and livestock.

Vendors run their own storefronts, catalogue, variants, inventory and delivery
zones. Customers build a server-side cart that spans vendors and check out once.
The API splits that cart into one **`VendorOrder`** per vendor, prices each vendor's
delivery against the chosen address, decrements stock atomically and freezes
line-item and address snapshots so history never changes underneath them. Payment
runs through Stripe PaymentIntents behind a signature-verified webhook.

The product taxonomy keeps two questions apart. `Category` says what a thing **is**
— Dry Food, Supplements, Beverages — and is a self-referential tree. `segments` and
`species` say who it is **for**. That separation is the design decision this schema
is built around; see **Design notes**.

Everything that happens *because* of an order — notifications, emails, cache
invalidation — hangs off **domain events** emitted after the transaction commits, so
none of it can fail or slow down a checkout. The public catalogue is served through a
versioned **Redis cache**, emails go out through a retrying **BullMQ** queue, users get
**in-app and realtime notifications** over Socket.IO, and vendors upload product images
**straight to an S3-compatible bucket** through presigned URLs.

Both halves exist: the Nest API in `apps/api`, and a Next.js 16 web client in `apps/web`
with the storefront, customer account, vendor portal and admin console. Vendors are paid
through Stripe Connect after each delivery.

**See it running in five minutes:** [Getting started](#getting-started).
**What changed for the web client:** [docs/backend-changes.md](docs/backend-changes.md) ·
[docs/web-tutorial.md](docs/web-tutorial.md) · [docs/roadmap-completion.md](docs/roadmap-completion.md)

---

## Status at a glance

| Area | State |
|---|---|
| REST API — 16 domain modules + 5 infrastructure modules | ✅ built |
| JWT auth, refresh rotation, reuse detection | ✅ built |
| RBAC + per-resource ownership guards | ✅ built |
| Persisted cart → atomic checkout → cancellation with restock | ✅ built |
| Stripe PaymentIntents + idempotent webhook | ✅ built |
| Category tree, reviews gated on delivered purchase | ✅ built |
| Admin analytics | ✅ built |
| Rate limiting, global exception mapping, OpenAPI docs | ✅ built |
| `/api/v1` global prefix, `/health` excluded | ✅ built |
| Pagination, sorting and filtering on public listings | ✅ built |
| Segment and species faceting, with a segment hierarchy | ✅ built |
| Vendor-suggested species with admin approval and merge | ✅ built |
| Recursive category filtering — a parent includes its subtree | ✅ built |
| Free-text product search | ✅ built |
| Categories scoped to segments, validated against products | ✅ built |
| **`ProductVariant`** — price and stock per variant | ✅ built |
| **`Address`** — saved addresses, exactly one default | ✅ built |
| **`DeliveryZone`** — vendor-scoped, most-specific-wins pricing | ✅ built |
| **`VendorOrder`** — per-vendor order splitting and fulfilment | ✅ built |
| Vendor approval flow, with an admin review queue | ✅ built |
| Domain events — side effects run after the commit, never inside it | ✅ built |
| Redis read-through cache for the public catalogue, invalidated on write | ✅ built |
| BullMQ email queue — retries with backoff, idempotent job ids | ✅ built |
| **`Notification`** — in-app inbox plus Socket.IO push | ✅ built |
| **`ProductImage`** — presigned direct-to-bucket uploads (S3, R2, MinIO) | ✅ built |
| Structured request logging with request ids | ✅ built |
| **Markets** → categories → subcategories, with contextual filters per category | ✅ built |
| Product merchandising: brand, offers, kinds, facet attributes, kind-specific details | ✅ built |
| Facet filtering and counts, related products, rating and sales aggregates | ✅ built |
| Checkout quote: the cart split per vendor and priced for an address | ✅ built |
| Platform commission, vendor statements, **Stripe Connect payouts** (Accounts v2) | ✅ built |
| Vendor logo upload, nightly orphaned-object cleanup, Sentry error tracking | ✅ built |
| Per-visitor rate limiting behind the web server, refresh-token grace window | ✅ built |
| Demo seed: 56 products, 11 vendors, two months of order history | ✅ built |
| Test suite: 601 unit, 107 end-to-end | ✅ built |
| **Next.js 16 web client**: storefront, account, vendor portal, admin console | ✅ built |
| **Technical support desk**: tickets, priority × response targets, agent role, customer and order lookup, system status, support references on errors | ✅ built |
| Mobile app (Expo) | 🚧 planned |

---

## Technical support

Nuvita includes the tooling and the practice for supporting it. Everything is
in the top-level **[technical-support/](technical-support/README.md)** folder.

- **For customers:** Help & support in the account, "Problem with this order?"
  on every order, and a **support reference** on every error, which is the
  API's request id. Customers are notified when an agent replies.
- **For agents** (`/support`):
  - a queue sorted by priority and first-response deadline, with on track,
    at risk and overdue badges;
  - internal notes, canned replies, and escalation to named teams;
  - a customer view, and order lookup by `NV-` reference;
  - a live **system status** page.
- **Policy:**
  - [priority = impact × urgency](technical-support/sla-and-priority.md), with
    first-response targets of P1 1h, P2 4h, P3 24h and P4 72h;
  - [runbooks](technical-support/runbooks.md) for every recurring problem;
  - [escalation rules](technical-support/escalation.md);
  - [canned replies and house style](technical-support/macros.md);
  - [root-cause write-ups of real incidents](technical-support/incidents.md).

---

## Roles

| Role | Can |
|---|---|
| **Customer** | ✅ browse vendors, products, categories · search and filter · manage a cart across vendors and variants · save addresses · check out · cancel while `PENDING` · review delivered purchases · get in-app, realtime and email updates as each vendor moves their order |
| **Vendor** | ✅ create storefronts · manage own products, variants and stock · upload product images · set delivery zones · read and advance own `VendorOrder`s · get notified and emailed about new orders and approval · ✅ Stripe Connect payouts and statements · ✅ storefront profile and logo |
| **Admin** | ✅ manage categories · approve and revoke vendors · approve, correct and merge species · move any order's status · platform analytics · ✅ markets, category filters, commission rates, payout retry · 🚧 disputes |

Roles are boolean flags on `User` (`isVendor`, `isAdmin`) carried in the access token,
so guards authorize without a database round trip.

Creating a vendor flips `isVendor` on the owner inside the same transaction, but a new
vendor is **`isApproved: false`** and invisible: it is absent from `GET /vendors` and
its products are absent from `GET /products` until an admin approves it. Approval is
idempotent, and revoking it hides the storefront again without deleting anything.

---

## Target architecture

```
┌──────────────────────────────────────────────────────────────────┐
│   ✅ Next.js 16 — App Router, backend-for-frontend (apps/web)    │
│  storefront │ account │ vendor │ admin │ /api/* forwarder        │
└───────────────┬───────────────────────────────┬──────────────────┘
                │ HTTPS / REST                  │ ✅ Socket.IO
┌───────────────▼───────────────────────────────▼──────────────────┐
│            ✅ NestJS 11 — Modular REST API                        │
│  Request id │ Auth │ Guards │ Pipes │ Exception filter │ Throttler│
│                                                                  │
│  domain modules ──emit after commit──▶ ✅ event listeners         │
│                                         ├─ notifications + push  │
│                                         ├─ email jobs            │
│                                         └─ cache invalidation    │
└────┬─────────────────┬──────────────────────┬─────────────┬──────┘
     │                 │                      │             │
┌────▼───────┐  ┌──────▼────────────┐  ┌──────▼──────┐  ┌───▼───────────┐
│ ✅ Prisma 7 │  │ ✅ Redis           │  │ ✅ Stripe    │  │ ✅ Resend      │
│   + pg     │  │  cache + BullMQ   │  │ ✅ Connect   │  │   email       │
└────┬───────┘  └───────────────────┘  └─────────────┘  └───────────────┘
     │
┌────▼───────────┐   ┌─────────────────────────────┐
│ ✅ PostgreSQL 16│   │ ✅ S3-compatible bucket      │
│                │   │  AWS S3 · Cloudflare R2 ·   │
└────────────────┘   │  MinIO — presigned uploads  │
                     └─────────────────────────────┘
```

### Patterns

- ✅ **Domain-driven modules** — one NestJS module per business domain
- ✅ **Global `PrismaService`** with the Prisma 7 `pg` driver adapter
- ✅ **JWT refresh rotation** — 15m access tokens, SHA-256-hashed 7d refresh tokens
- ✅ **Atomic checkout** — vendor splitting, delivery pricing, stock decrement, order
  creation and cart clearing in one `$transaction`
- ✅ **Snapshots over joins for history** — `productName`, `variantName`, `unitPrice`
  and the whole shipping address are frozen onto the order
- ✅ **Centralised Prisma error mapping** — `P2002` → 409, `P2025` → 404, `P2003` → 400
- ✅ **Taxonomy and facets kept apart** — `Category` says what a product *is*,
  `segments` and `species` say who it is *for*
- ✅ **Derived parent status** — `Order.status` is recomputed from its `VendorOrder`
  rows rather than written directly
- ✅ **Scoped reads, not post-hoc checks** — ownership goes into the `where` clause, so
  a query cannot return someone else's row and forget to reject it
- ✅ **One app-configuration function** — `src/app.setup.ts` is called by both `main.ts`
  and the e2e suite, so the tested app cannot drift from the real one
- ✅ **Domain events after commit** — services emit a fact once the transaction has
  resolved; listeners handle notifications, email and cache, and each one is guarded so
  a failure is logged rather than surfaced to the buyer
- ✅ **Cache as an optimisation, never a dependency** — a Redis error is a cache miss,
  and invalidation bumps a namespace version instead of scanning for keys
- ✅ **BullMQ for email** — 3 attempts with exponential backoff, deterministic job ids
  so a repeated event cannot send the same email twice, failures kept for inspection
- ✅ **Write first, push second** — a notification row is committed before it is pushed
  over the socket, so a client never shows something that vanishes on refresh
- ✅ **Direct-to-bucket uploads** — the API signs, the browser uploads, the API verifies
  the object exists before recording it; file bytes never pass through the server
- ✅ **One log line per request** — JSON with request id, status, duration and user id,
  written by the interceptor on success and by the exception filter on failure
- ✅ **Monorepo** via npm workspaces (`apps/api`, `apps/web`, `packages/*`)
- ✅ **Payouts queue**: a delivered vendor order is settled and transferred to the vendor's Connect account
- ✅ **Backend-for-frontend**: tokens live in httpOnly cookies on the web origin; the browser never holds one

---

## Domain model

### Today ✅

```
User  (isVendor / isAdmin flags)
 ├── RefreshToken (1:N)   hashed, rotated on use
 ├── Notification (1:N)   inbox row, pushed over Socket.IO; readAt marks it read
 ├── Address (1:N)        exactly one isDefault
 ├── Vendor (1:N)         a user may run several storefronts
 │    ├── isApproved      invisible to the public until an admin approves
 │    ├── Product (1:N)
 │    │    ├── ProductVariant (1:N)   price + stock per variant
 │    │    └── ProductImage (1:N)     bucket key, never a URL; ordered by position
 │    ├── DeliveryZone (1:N)          country / state / city, most specific wins
 │    └── VendorOrder (1:N)           this vendor's half of a buyer order
 ├── Cart (1:1)           persisted server-side
 │    └── CartItem (1:N)  one line per (cart, product, variant)
 ├── Order (1:N)
 │    ├── itemsTotal + deliveryTotal = total
 │    ├── shippingAddressId → Address  (SetNull)
 │    ├── shippingSnapshot  Json       frozen copy of the address
 │    ├── VendorOrder (1:N)            one per vendor in the cart
 │    └── OrderItem (1:N)              snapshots name, variant and unitPrice
 └── Review (1:N)         unique per (product, author)

OrderItem belongs to BOTH an Order and a VendorOrder

Category   self-referential tree (parent / children)
 ├── segments[]           which segments this category belongs to; empty = any
 └── Product (1:N)        what the thing IS

Species    Dog · Chicken · …, each tagged with its own Segment
 └── Product (M:N)        which animals it suits

Segment    HUMAN · PET · LIVESTOCK (· POULTRY · AQUACULTURE, kinds of livestock)
 └── Product.segments[]   who it is FOR - an array, so one product serves several

Payment → Order (1:N)     one row per Stripe PaymentIntent

OrderStatus        PENDING · PAID · SHIPPED · DELIVERED · CANCELLED
VendorOrderStatus  PENDING · ACCEPTED · SHIPPED · DELIVERED · CANCELLED
PaymentStatus      PENDING · SUCCEEDED · FAILED
NotificationType   ORDER_PLACED · ORDER_CANCELLED · VENDOR_ORDER_PLACED ·
                   VENDOR_ORDER_STATUS · VENDOR_APPROVED · SPECIES_APPROVED
```

### Added for the web client ✅

```
Market (1:N Category)     storefront navigation row; merchandising, not taxonomy
Category                  + marketId, description, imageUrl, position, featured,
                            filters  [{ key, label, options[] }]
Product                   + brand, compareAtPrice, unit, kind (ProductKind), badges,
                            attributes {key: [values]}, details (kind sections),
                            requiresPrescription, coldChain,
                            ratingAvg / ratingCount / soldCount (aggregates)
Vendor                    + tagline, city, coverImageUrl, brandColor, logoKey (uploaded),
                            stripeAccountId, payoutsEnabled, commissionRate
VendorOrder               + commissionRate, commissionAmount, payoutAmount,
                            payoutStatus (NOT_DUE · PENDING · PAID · FAILED),
                            stripeTransferId, paidOutAt
RefreshToken              + revokedAt (10 s reuse grace window)
```

### Planned 🚧

```
ProductVariant
 └── Batch (1:N)          lot number + expiry, a prerequisite for recalls
```

---

## Design notes

The decisions in the code worth knowing about. All of these are built.

### Why audience is a facet, not a parent category

The catalogue covers people, pets and livestock, but those are not three branches of
one tree. Make `Pets` a parent category and you need a `Supplements` node under it,
another under `Livestock`, another under `People` — the same subtree cloned three
times. Worse, a salmon oil that suits both dogs and their owners has to pick one
branch or be listed twice.

So `Category` carries only *what the thing is* — Dry Food, Supplements, Feeders,
Beverages — and stays audience-agnostic. Who it is for lives in two separate fields:

- **`segments`** — `HUMAN` · `PET` · `LIVESTOCK` · `POULTRY` · `AQUACULTURE`, a
  Postgres enum array on `Product`. A small closed set, so the database enforces the
  vocabulary and there is no join. Indexed with GIN, because a B-tree cannot answer
  *does this array contain `PET`*.
- **`species`** — a many-to-many to `Species` (Dog, Chicken, …). Open-ended, carries
  its own name and slug for category pages, and extends without a migration.

They are deliberately independent. Species mostly implies segment — a dog is a pet —
but segment is still stored on the product, because species-agnostic items exist (a
feed scoop, a stable disinfectant) and humans are not in the species table.

Filtering uses `hasSome`, not `hasEvery`: ticking two segment boxes means *either*,
which is what a shopper expects. `set`, not `connect`, on `PATCH`, so editing a
product replaces its species list rather than appending to it — and `speciesIds: []`
clears it.

`POULTRY` and `AQUACULTURE` are kinds of livestock rather than peers of it, so the
enum carries two levels. Each product is tagged with the one accurate value, and
`src/products/segment-hierarchy.ts` widens the *filter* instead — asking for
`LIVESTOCK` matches all three, asking for `POULTRY` stays narrow. Expanding on read
rather than on write means a vendor cannot forget to add the parent, and a chicken
feed can never go missing from the livestock navigation.

### Some categories do belong to a segment

Facets and taxonomy are separate, but they are not unrelated: *Dog Food* is a `PET`
category in a way that *Supplements* is not. So `Category.segments` is an optional
enum array with a deliberate meaning for empty:

- **empty** — the category spans every segment. Supplements, Beverages, Equipment.
- **populated** — the category only accepts products in those segments.

Creating or re-categorising a product checks the two against each other and rejects
the mismatch with a `400`, so *Dog Food* cannot end up tagged `HUMAN`. Without that
check such a product is invisible from both directions: it does not show up for
shoppers browsing pet food, and it does not show up for shoppers browsing by segment
either. The check is skipped entirely when the category declares no segments, so
generic categories stay generic.

On `PATCH`, the segments validated are *the ones in force after the patch* — the new
list if the request carries one, otherwise the product's current list. Validating only
what was sent would let a category change slip a product out of alignment.

### Who may add a species

Shared catalogue vocabulary is open to vendors but not unmoderated. A vendor whose
product needs a species nobody has listed `POST`s it and gets it back immediately,
flagged `isApproved: false`:

- **usable at once** on their own products, so nothing is blocked on review
- **hidden from `GET /species`**, so no shopper sees an unreviewed suggestion
- **deduplicated by slug** — a second vendor submitting `alpaca` receives the
  existing row untouched rather than a `409`, so the race is settled by a single
  `upsert` rather than by the application

An admin then approves it, corrects the name or segment, or merges a duplicate into
the real species. Merging moves every product link inside one transaction before
deleting the duplicate — the join table cascades, so an unwrapped delete would
silently drop the associations it had not yet moved. Deleting a species that
products still reference is refused with a `409` pointing at merge instead.

### One buyer order, one order per vendor

A cart spans vendors; fulfilment does not. Each vendor packs, ships and gets paid for
its own part on its own timeline, so checkout groups the cart by vendor and writes one
**`VendorOrder`** per group, each with its own status, subtotal and delivery fee.

The buyer still sees one `Order`. Its status is **derived, never written by a vendor**:
after any `VendorOrder` moves, the parent is recomputed from the least advanced of its
live siblings, so an order reads `SHIPPED` only once every vendor has shipped and
`DELIVERED` only once all of them have arrived. Cancelled siblings are excluded from
that calculation — otherwise a single cancellation would pin the parent in place
forever — and if *every* part is cancelled the parent becomes `CANCELLED` too.

`VendorOrder` transitions are forward-only and terminal states are final
(`PENDING → ACCEPTED | CANCELLED`, `ACCEPTED → SHIPPED | CANCELLED`,
`SHIPPED → DELIVERED`). Without that table a vendor could walk a `DELIVERED` order
back to `PENDING`, or un-cancel one whose stock has already been returned.

Vendors are scoped to the `VendorOrder`, not the parent: `GET /orders/vendor-orders/:id`
exposes the items, the delivery address and nothing at all about the other vendors
sharing that buyer order.

`OrderItem` belongs to both the `Order` and the `VendorOrder`, which means it cannot be
nest-created under either one alone — the row needs both foreign keys, so checkout
creates the `VendorOrder` first and then `createMany`s its items.

### Variants are additive

`ProductVariant` carries its own `price`, `stock` and optional `sku`. A product with no
variants keeps using `Product.price` and `Product.stock`, so adding the table required
no backfill and simple products stay simple.

Where a product *does* have variants, its own price is meaningless — nobody sells the
abstract product. So adding one to a cart without choosing a variant is a `400` naming
how many options exist, rather than a silent fallback to a price that is not for sale.
The cart also checks that the variant actually belongs to the product named, or a buyer
could pair a cheap variant id with an expensive product.

Stock moves to wherever it lives: checkout decrements the variant when the line has
one and the product otherwise, and cancellation returns it to the same place.
Returning a variant line's stock to the product would inflate a number nothing sells
from.

Because a cart can now hold 5kg *and* 25kg of the same product, `productId` no longer
identifies one cart line, so cart lines are addressed by their own id.

### Delivery is priced per vendor, most specific wins

A `DeliveryZone` is vendor-scoped and matched on country, then state, then city, where
a `null` means *anywhere in the level above*. One country-wide row is therefore a
complete, valid configuration. Candidates are fetched in a single query and ranked in
code — city (2) beats state (1) beats country (0) — rather than three round trips, and
`freeAbove` waives the fee at a subtotal threshold.

Checkout resolves a fee for **every** vendor in the cart and refuses the whole order
with a `400` if any of them does not deliver to the chosen address. It resolves them
*inside its own transaction* — `DeliveryZonesService.resolve` takes an optional
transaction client for exactly this — so the zones it priced against cannot change
between quoting and writing.

### Two unique indexes Prisma cannot express

`CartItem.variantId` and `DeliveryZone.state` / `.city` are nullable, and in Postgres
`NULL` is not equal to `NULL`. A plain `@@unique([cartId, productId, variantId])`
therefore does **not** stop the same no-variant product being added twice: both rows
have a null `variantId`, both are allowed. Prisma 7 has no `nullsNotDistinct`, so the
real constraints are hand-written expression indexes in the migration:

```sql
CREATE UNIQUE INDEX "CartItem_cart_product_variant_key"
  ON "CartItem"("cartId", "productId", COALESCE("variantId", ''));

CREATE UNIQUE INDEX "DeliveryZone_vendor_scope_key"
  ON "DeliveryZone"("vendorId", "country", COALESCE("state", ''), COALESCE("city", ''));
```

Because Prisma does not know these exist, the services cannot `upsert` against them:
the cart does find-then-write, and `DeliveryZonesService` checks the scope explicitly
so the normal path returns a readable `409` instead of a raw constraint violation.

A consequence worth remembering: `prisma db push` applies the schema but **not**
migration SQL, so a database built with `db push` silently lacks both indexes. The e2e
suite uses `prisma migrate deploy` precisely so it tests the schema that production
runs.

### Addresses are owned, and orders do not trust them

Every `AddressesService` method takes the caller's `userId` and puts it in the `where`
clause rather than checking ownership after the fact, so a query cannot return someone
else's row at all. A missing or foreign address is a `404`, not a `403` — a `403` would
confirm that the id exists. Checkout looks the address up the same way, scoped to the
buyer.

The first address a user saves is their default whatever the request says, and
promoting another clears the rest inside a transaction, so there is never a user with
two defaults or none. Deleting the default promotes a replacement.

Orders keep a **`shippingSnapshot`**: `Order.shippingAddressId` is `onDelete: SetNull`,
so a buyer may edit or delete an address freely and a past order still records where it
actually went.

### Money, stock, tokens

**Money is stored in minor units.** `Product.price`, `ProductVariant.price`,
`DeliveryZone.fee` and the order totals are all `Int` — cents, kobo, pence. No floating
point anywhere near a price. `Order.total` is `itemsTotal + deliveryTotal`, both stored.

**Stock decrements are race-safe.** Each line uses a conditional
`updateMany({ where: { id, stock: { gte: quantity } } })`; a `count` of `0` means
someone else took the last unit first, and the whole transaction rolls back with `409`.
A read-then-write would let two simultaneous checkouts both pass the check.

**Line items are immutable.** `OrderItem` stores `productName`, `variantName` and
`unitPrice` as they were at purchase, so renaming or repricing never rewrites history.
`OrderItem.product` uses `onDelete: Restrict` and `OrderItem.variant` likewise;
`CartItem` cascades, because a cart is ephemeral and an order is a record. A variant
that has been ordered cannot be deleted — the API says so with a `409` pointing at
`isActive` rather than leaking a foreign-key error.

**Cancellation restocks.** `PATCH /orders/:id/cancel` re-reads the status inside the
transaction, refuses anything but `PENDING`, returns stock to the variant or product it
came from, and cancels every `VendorOrder`. `PATCH /orders/:id` explicitly rejects
`CANCELLED` so the restock path cannot be bypassed.

**Refresh tokens rotate, and reuse is detected.** Tokens are stored as SHA-256 hashes and
consumed with a conditional delete. A token that verifies but has no row was already
redeemed — treated as theft, and every session for that user is dropped. A token that
merely aged out retires only itself.

**Login timing is constant.** An unknown email is compared against a dummy bcrypt hash at
the same cost factor, so response time cannot be used to enumerate registered addresses.

**Stripe calls are idempotent.** `createIntent` passes an idempotency key derived from the
order, so a reloaded checkout page gets the same intent back rather than a second payable
one. The webhook acknowledges intents it holds no row for — rather than erroring and
triggering three days of retries — and refuses to mark a cancelled order paid.

**Route declaration order is load-bearing.** Nest matches in declaration order, so every
literal route (`/species/mine`, `/vendors/pending`, `/orders/vendor-orders/:id`) is
declared before the `:id` route that would otherwise swallow it.

### Side effects are events, and none of them can fail a request

`OrdersService` does not know that emails, Redis or websockets exist. Checkout,
cancellation and vendor-order status changes emit `order.placed`, `order.cancelled` and
`vendor-order.status-changed`; vendor approval emits `vendor.approved`. Each is emitted
**after** `$transaction` resolves — an event emitted inside it would still fire if the
transaction went on to roll back, and the email it queued would describe an order that
never existed.

One listener turns those events into notifications, email jobs and cache invalidation.
Each step is wrapped separately, so a mail outage still writes the notification, and a
Redis outage still sends the email. The order itself has already been committed and
returned by then.

### The cache is versioned, not scanned

Listings are cached per query — `?page=1&limit=20` and `?limit=20&page=1` normalise to
the same key — under a namespace version: `products:v7:list:…`. A write bumps the
version, which orphans every key in the namespace at once; they expire on their TTL
(30s for products, 60s for vendors). Scanning Redis for matching keys to delete would be
slow and racy. The version counter itself has no TTL, or expired counters would make
stale keys reachable again.

Every cache read and write goes through one guard: an error is logged and treated as a
miss. Only the database query inside a cache miss is allowed to throw. Without
`REDIS_URL` the cache falls back to process memory, which is fine for one instance and
wrong for several.

### Email is queued, retried and deduplicated

Listeners never call the mail provider. They enqueue a job holding **ids only**, and the
worker reads fresh rows when it runs, so an email can never contain a stale snapshot of
an order. Job ids are deterministic (`order-confirm-<orderId>`,
`order-status-<vendorOrderId>-<status>`), so an event delivered twice queues one job.
Jobs retry 3 times with exponential backoff; a job whose order no longer exists fails
with `UnrecoverableError` instead of retrying forever. Without `RESEND_API_KEY` the
worker logs each email instead of sending it.

### Notifications are rows first, sockets second

A notification is written to Postgres, then pushed to the room `user:<id>` on the
`/notifications` Socket.IO namespace. Rooms rather than socket ids mean a user with three
tabs open gets it in all three, and a user who is offline loses nothing — the inbox
endpoints read the same rows. Sockets authenticate once, at connection, with the same
JWT access token as the REST API (`auth: { token }` or an `Authorization` header). A bad
token gets `unauthorized` and a disconnect, without saying whether it was expired or
malformed.

### Images go straight to the bucket

Uploading is two calls. `POST /products/:id/images/presign` returns a URL valid for 5
minutes whose signature pins the **content type and exact byte length**, so it cannot be
reused for a larger or different file. The browser `PUT`s the bytes directly to the
bucket. `POST /products/:id/images` then checks the key was issued for **this** product
and that the object actually exists before writing the row.

- **Types** are an allow-list: JPEG, PNG, WebP and AVIF. SVG is refused, because it can
  carry script.
- **Limits:** 5 MiB per image.
- **Keys** are random UUIDs under `products/<productId>/`, never the client's filename.
- **Rows store the key, not a URL.** Reads get a CDN URL when `S3_PUBLIC_BASE_URL` is set,
  and otherwise a signed GET valid for an hour, so the bucket can stay private.
- **Deleting** removes the row first and then the object. A stranded object is invisible;
  a row pointing at nothing is a broken image on the storefront.

### Every request has an id

`x-request-id` is accepted from upstream or generated, set on the response, and included
in a single JSON log line per request: method, path, status, duration and user id.
Request bodies are never logged, because they carry passwords and card data. Failed
requests are logged by the exception filter rather than the interceptor, because only
the filter knows the status the client was actually sent — a Prisma `P2002` is a 409, not
a 500.

---

## API reference

Every endpoint below is served under **`/api/v1`** — so `/auth/login` is really
`POST /api/v1/auth/login`. The paths are written relative to that prefix for
readability. `GET /health` is the one exception and stays at the root, where uptime
checks expect it. Interactive docs are at `/api/docs`, also unprefixed.

### Auth
| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `POST` | `/auth/register` | public | returns a token pair · 5/min |
| `POST` | `/auth/login` | public | returns a token pair · 5/min |
| `POST` | `/auth/refresh` | public | rotates the pair · 5/min |
| `POST` | `/auth/logout` | public | invalidates one refresh token · 5/min |

### Users
| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/users` | admin |
| `GET` · `PATCH` · `DELETE` | `/users/:id` | self or admin |

### Vendors
| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/vendors` | authenticated — created unapproved |
| `GET` | `/vendors` | public, paginated — **approved only** |
| `GET` | `/vendors/pending` | admin — the approval queue |
| `GET` | `/vendors/:id` | public |
| `PATCH` | `/vendors/:id/approve` | admin — idempotent |
| `PATCH` | `/vendors/:id/revoke` | admin — hides without deleting |
| `PATCH` · `DELETE` | `/vendors/:id` | vendor owner or admin |

### Products
| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/products` | owner of the target vendor |
| `GET` | `/products` | public, paginated, searchable and filterable — **approved vendors only** |
| `GET` | `/products/:id` | public |
| `PATCH` · `DELETE` | `/products/:id` | product's vendor owner or admin |

### Product variants
| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/products/:id/variants` | public — cheapest first |
| `POST` | `/products/:id/variants` | product's vendor owner or admin |
| `GET` | `/variants/:variantId` | public |
| `PATCH` | `/variants/:variantId` | product's vendor owner or admin |
| `DELETE` | `/variants/:variantId` | owner or admin — `409` once ordered |

### Addresses — all authenticated, always scoped to the caller
| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/addresses` | default first |
| `POST` | `/addresses` | the first one saved becomes the default |
| `GET` · `PATCH` · `DELETE` | `/addresses/:id` | `404` if it is not yours |

### Delivery zones
| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/vendors/:id/delivery-zones` | public |
| `GET` | `/vendors/:id/delivery-quote?state=&city=&country=&subtotal=` | public — `null` when the vendor does not deliver there |
| `POST` | `/vendors/:id/delivery-zones` | vendor owner or admin · `409` on an overlapping scope |
| `PATCH` · `DELETE` | `/delivery-zones/:zoneId` | zone's vendor owner or admin |

### Species
| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/species` | public — approved only, A-Z, `?segment=` filterable |
| `GET` | `/species/mine` | authenticated — your suggestions, pending included |
| `GET` | `/species/pending` | admin — the review queue |
| `GET` | `/species/:id` | public |
| `POST` | `/species` | vendor — creates unapproved, or returns the existing match (5/hour) |
| `PATCH` | `/species/:id/approve` | admin |
| `PATCH` | `/species/:id` | admin — correct name or segment |
| `POST` | `/species/:id/merge` | admin — move product links to `targetId`, delete this one |
| `DELETE` | `/species/:id` | admin — only when no product references it |

#### Paginated listings

`GET /products` and `GET /vendors` return a page, not a bare array:

```json
{
  "data": [ { "id": "...", "name": "Cold Pressed Ginger Shot 250ml", "price": 4999 } ],
  "meta": { "total": 47, "page": 2, "limit": 20, "pageCount": 3 }
}
```

| Parameter | Default | Notes |
|---|---|---|
| `page` | `1` | 1-based; a page past the end returns an empty `data` |
| `limit` | `20` | capped at `100`, so no request can pull the whole table |
| `sortBy` | `createdAt` | products: `createdAt`, `price`, `name`, `stock` · vendors: `createdAt`, `name` |
| `order` | `desc` | `asc` or `desc` |
| `q` | — | products only; case-insensitive match across name and description |
| `vendorId` | — | products only; the `total` reflects the filter |
| `categoryId` | — | products only; **includes the whole subtree** of that category |
| `segments` | — | products only; repeat the key to widen — `?segments=PET&segments=HUMAN` matches **either**. `LIVESTOCK` also matches `POULTRY` and `AQUACULTURE` |
| `speciesId` | — | products only; matches products connected to that species |

Anything outside those bounds is a `400` before the query is built — `?limit=10000`,
`?page=0` and `?sortBy=passwordHash` are all rejected. Unknown parameters are stripped
and ignored. The page and its `total` are read in one transaction, so they never
disagree.

`categoryId` walks the tree with a recursive CTE, so picking *Dog Food* also returns
*Dog Food › Puppy Food*. The recursion uses `UNION` rather than `UNION ALL`, which is
the cycle guard: a repeated row ends the walk, so even a malformed tree returns a
finite set instead of hanging. Re-parenting a category under its own descendant is
rejected with a `400` before it can create such a tree.

`q` uses `ILIKE '%…%'`, which cannot use an index — fine at this size, and the line to
replace with a `tsvector` column and a GIN index when the catalogue grows.

### Categories
| Method | Endpoint | Access |
|---|---|---|
| `POST` · `PATCH` · `DELETE` | `/categories[/:id]` | admin |
| `GET` | `/categories`, `/categories/:id` | public |

Categories accept an optional `segments` array. Empty means the category spans every
segment; populated means products in it must match.

### Cart — all authenticated, always scoped to the caller
| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/cart` | items include their product and variant |
| `POST` | `/cart/items` | `{ productId, variantId?, quantity }` — increments an existing line |
| `PATCH` · `DELETE` | `/cart/items/:itemId` | **cart item id**, not product id |
| `DELETE` | `/cart` | empties the cart |

### Orders — all authenticated
| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/orders` | checks out the caller's cart — **requires `{ shippingAddressId }`** |
| `GET` | `/orders` | the caller's own orders, with their vendor orders |
| `GET` | `/orders/vendor/:vendorId` | that vendor's owner — its `VendorOrder`s, `?status=` filterable |
| `GET` | `/orders/vendor-orders/:vendorOrderId` | that vendor order's owner |
| `PATCH` | `/orders/vendor-orders/:vendorOrderId/status` | that vendor order's owner — forward only |
| `GET` | `/orders/:id` | buyer or admin |
| `PATCH` | `/orders/:id` | admin — set status |
| `PATCH` | `/orders/:id/cancel` | buyer or admin, `PENDING` only |

`POST /orders` returns `400` when the cart is empty, a product or variant is no longer
available, or **any vendor in the cart does not deliver to the chosen address**; `404`
when the address is not the caller's; `409` when stock ran out mid-checkout.

### Product images
| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/products/:id/images` | public — each row with a CDN or signed read URL |
| `POST` | `/products/:id/images/presign` | product's vendor owner or admin — step 1 |
| `POST` | `/products/:id/images` | product's vendor owner or admin — step 2, after the upload |
| `DELETE` | `/product-images/:imageId` | product's vendor owner or admin |

### Notifications — all authenticated, always scoped to the caller
| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/notifications?unreadOnly=true` | own, newest first, paginated |
| `GET` | `/notifications/unread-count` | own |
| `PATCH` | `/notifications/read-all` | own |
| `PATCH` | `/notifications/:id/read` | own — `404` for anyone else's |

Realtime: connect a Socket.IO client to the **`/notifications`** namespace — not under
`/api/v1` — with `auth: { token: <access token> }`. The server emits `ready` once
authenticated and `notification` for each new row; `ping` echoes back for a liveness check.

```ts
const socket = io('http://localhost:3000/notifications', { auth: { token } });
socket.on('notification', (n) => { /* show it, bump the unread badge */ });
```

### Reviews
| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/reviews` | authenticated, delivered purchase required |
| `GET` | `/reviews?productId=`, `/reviews/:id` | public |
| `PATCH` · `DELETE` | `/reviews/:id` | author or admin |

### Payments · Admin · Health
| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/payments/create-intent` | authenticated, own `PENDING` order |
| `POST` | `/payments/webhook` | Stripe signature |
| `GET` | `/admin/stats` | admin |
| `GET` | `/health` | public |

A global rate limit of 100 requests/minute applies, auth routes are tightened to
5/minute, and the Stripe webhook is exempt.

---

## Repository structure

```
nuvita/
├── apps/
│   ├── api/                        # NestJS API (see docs/backend-changes.md)
│   │   ├── src/
│   │   │   ├── main.ts · instrument.ts (Sentry) · app.module.ts · app.setup.ts
│   │   │   ├── common/             # dto, filters, guards (client-ip throttler), utils
│   │   │   ├── auth/ users/ vendors/ markets/ categories/ species/
│   │   │   ├── products/ product-variants/ carts/ orders/ reviews/
│   │   │   ├── addresses/ delivery-zones/ payments/ payouts/ admin/
│   │   │   ├── support/            # tickets, SLA rules, canned replies, system status
│   │   │   ├── notifications/      # inbox + Socket.IO gateway
│   │   │   ├── uploads/            # presigned images, logos, nightly cleanup
│   │   │   ├── events/ cache/ queues/ mail/ prisma/
│   │   ├── prisma/
│   │   │   ├── schema.prisma · migrations/
│   │   │   ├── seed.ts             # species + the demo marketplace
│   │   │   └── seed-data/catalog.json
│   │   └── test/                   # e2e suites + disposable-DB guard
│   └── web/                        # Next.js 16 (see docs/web-tutorial.md)
│       └── src/
│           ├── proxy.ts            # token refresh + route protection
│           ├── app/
│           │   ├── (shop)/         # storefront + /account
│           │   ├── (auth)/         # /login, /register
│           │   ├── vendor/         # vendor portal
│           │   ├── admin/          # admin console
│           │   ├── support/        # support desk for agents
│           │   └── api/            # [...path] forwarder, session/token
│           ├── components/         # shell, shop, product, checkout, account, dash, vendor, admin
│           └── lib/                # api, session, cookies, actions, hooks, types
├── technical-support/              # support guide, runbooks, SLAs, escalation, incident reports
├── docs/                           # backend changes, web tutorial, roadmap completion
├── dev/                            # local stack config
├── docker-compose.yml              # Postgres, Redis, S3-compatible storage
└── package.json                    # npm workspaces
```

---

## Getting started

### Prerequisites

- Node.js 22+
- Docker (for local Postgres and Redis, and for the e2e stack)
- Optional: Stripe test keys, an S3-compatible bucket, a Resend API key

### Install and run (local demo)

```bash
git clone <your-repo-url> nuvita && cd nuvita
npm install

npm run stack:up                        # Postgres 5432 + Redis 6379 in Docker

cp apps/api/.env.example apps/api/.env
#   DATABASE_URL="postgresql://nuvita:nuvita@localhost:5432/nuvita"
#   JWT_SECRET / JWT_REFRESH_SECRET: two long random strings
#   PAYMENTS_MODE="demo"                 checkout without a card (never in production)
#   INTERNAL_API_SECRET="<random>"       the same value goes in apps/web/.env.local

npm run db:migrate                      # migrate deploy - never db push
npm run db:seed                         # species + the full demo marketplace

cp apps/web/.env.example apps/web/.env.local   # API_URL, NEXT_PUBLIC_API_URL, INTERNAL_API_SECRET

npm run dev:api                         # http://localhost:3000  (Swagger: /api/docs)
npm run dev:web                         # http://localhost:3001
```

Demo accounts, all with the password **`nuvita-demo`**:

| Account | Try |
|---|---|
| `jordan@nuvita.test` | Customer: a four-vendor cart where Ridgeway does not deliver to Oakland until you pick **Ranch** at checkout; order tracking; reviews |
| `ridgeway@nuvita.test` | Vendor: dashboard, accept and ship orders, products and photos, delivery areas, payouts and statements |
| `admin@nuvita.test` | Admin: approve the pending vendor and species, commission rates, categories and filters |
| `support@nuvita.test` | Support agent: work the ticket queue at `/support`, look up customers and orders, check system status |

To put the demo on a hosted database such as Neon, use `npm run db:seed:remote -- --yes`.
It seeds locally and copies the data across in one transaction, because the seed is too
slow to run over the network. It **replaces all data** in the target.

Use `migrate deploy`, not `db push`: two unique indexes exist only in migration SQL and
`db push` would skip them. The seed runs under `tsx`, not `ts-node`. It is safe to repeat:
it skips the demo when a catalogue exists, and skips it in production unless
`SEED_DEMO=true`.

For image uploads locally, `npm run stack:storage` starts SeaweedFS on port 9000. Then set
`S3_ENDPOINT=http://localhost:9000`, `S3_BUCKET=nuvita-media`, the keys from
`dev/seaweedfs-s3.json`, and `S3_PUBLIC_BASE_URL=http://localhost:9000/nuvita-media`.

For real card payments, set `STRIPE_SECRET_KEY` in the API and
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` in the web app, and leave `PAYMENTS_MODE` empty. To
forward webhooks locally:

```bash
stripe listen --forward-to localhost:3000/api/v1/payments/webhook
```

### Environment

```env
DATABASE_URL="postgresql://user:password@localhost:5432/nuvita"

JWT_SECRET="..."
JWT_REFRESH_SECRET="..."

STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

PORT=3000

# Redis - cache and BullMQ. Unset: per-process cache, and email jobs never run.
REDIS_URL="redis://localhost:6379"

# Email. Unset key: each email is logged instead of sent.
RESEND_API_KEY="re_..."
MAIL_FROM="Nuvita <orders@your-domain.com>"

# Product images. Unset bucket or keys: the image endpoints answer 400.
S3_BUCKET="nuvita-media"
S3_REGION="us-east-1"
S3_ACCESS_KEY_ID="..."
S3_SECRET_ACCESS_KEY="..."
S3_ENDPOINT=""              # set for R2 / MinIO; leave empty for AWS
S3_PUBLIC_BASE_URL=""       # a CDN in front of a public bucket; empty = signed URLs

# Added for the web client - see apps/api/.env.example for every option
INTERNAL_API_SECRET=""      # shared with apps/web; per-visitor rate limiting
WEB_ORIGIN="http://localhost:3001"
PAYMENTS_MODE=""            # "demo" for card-free checkout (ignored in production)
PLATFORM_COMMISSION_RATE="0.12"
SENTRY_DSN=""
```

The API boots without Redis, Resend or S3, and only the feature that needs each one
stops working. Without S3 the image endpoints answer `400`; without Resend emails are
logged instead of sent. Without Redis the cache lives in process memory and email jobs
do not run — BullMQ keeps retrying its connection and logging errors, and `main.ts` warns
at startup not to run more than one instance that way.

Against a managed Postgres that sleeps when idle, add
`?connect_timeout=30&sslmode=require` — a cold start can otherwise surface as `P1001`
on the first connection and succeed on the next.

---

## Testing

```bash
npx tsc --noEmit        # type check first - it catches what Jest cannot
npm test                # 601 unit tests

npm run test:e2e:up     # start the throwaway Postgres and Redis containers
npm run test:e2e        # 107 tests, 4 suites, against a real database
npm run test:e2e:down   # tear it down
```

The end-to-end suite truncates every table before each test, so it refuses to start
unless `DATABASE_URL` points at a **loopback host** whose database name ends in `_test`.
`npm run test:e2e` supplies that URL inline; running Jest against the e2e config by hand
is blocked rather than pointed at your development database.

It builds its schema with `prisma migrate deploy`, not `db push`, so the two
hand-written COALESCE indexes are present and actually under test.

Coverage includes per-vendor order splitting, delivery-zone resolution and refusal,
variant pricing and stock, address ownership and defaulting, vendor approval gating the
public catalogue, recursive category filtering, category/segment validation, checkout,
stock exhaustion, cancellation and restock, cross-user authorization on orders,
vendors, products, addresses and accounts, review eligibility, the one-review-per-buyer
database constraint, admin role gating, and DTO validation.

The unit suite covers the newer infrastructure: event payloads and emit-after-commit
ordering, cache keys and versioned invalidation, queue job ids, the notification
service and gateway authentication, presigning and key ownership for images, and
request logging. Unit tests swap the cache and event emitter for the mocks in
`src/common/testing/infra-test-providers.ts`, so a service test never needs Redis.

`test/infrastructure.e2e-spec.ts` covers the infrastructure end to end: cache hits and
invalidation, live Socket.IO pushes and refused tokens, the presign → upload → confirm
image and logo flows (storage faked in memory), facet filters, the checkout quote, payout
settlement and statements, and concurrent refreshes inside the grace window.

For the web app: `npx tsc --noEmit -p apps/web`, `npm run lint:web`, `npm run build:web`.

---

## Tech stack

### Backend

| Layer | Technology | State |
|---|---|---|
| Framework | NestJS 11 | ✅ |
| Language | TypeScript 5 | ✅ |
| ORM | Prisma 7 + `pg` driver adapter | ✅ |
| Database | PostgreSQL 16 | ✅ |
| Auth | Passport (local + JWT), bcrypt | ✅ |
| Payments | Stripe PaymentIntents + webhooks | ✅ |
| Rate limiting | `@nestjs/throttler` | ✅ |
| Docs | Swagger / OpenAPI 3 | ✅ |
| Testing | Jest, Supertest, Dockerised Postgres and Redis | ✅ |
| Events | `@nestjs/event-emitter` | ✅ |
| Cache | Redis via `@nestjs/cache-manager` + Keyv | ✅ |
| Queue | BullMQ via `@nestjs/bullmq` | ✅ |
| File storage | S3-compatible, AWS SDK v3 presigned URLs | ✅ |
| Email | Resend | ✅ |
| Realtime | Socket.IO via `@nestjs/websockets` | ✅ |
| Logging | Nest logger, one JSON line per request | ✅ |
| Payouts | Stripe Connect (Accounts v2) + BullMQ | ✅ |
| Error tracking | Sentry (`@sentry/nestjs`) | ✅ |

### Frontend

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19 |
| Styling | Tailwind CSS v4, the prototype's design tokens and component classes |
| Session | httpOnly cookies + `proxy.ts` refresh + `/api/*` forwarder (backend-for-frontend) |
| Client data | TanStack Query |
| Forms | Server actions with `useActionState`; client mutations through `/api/*` |
| Payments | Stripe.js + Payment Element |
| Realtime | `socket.io-client` |
| Charts | Small dependency-free SVG charts |

---

## Roadmap

How each item below was finished: [docs/roadmap-completion.md](docs/roadmap-completion.md).

### Done: infrastructure
- [x] Redis cache for the public catalogue, invalidated on write
- [x] BullMQ queue for email
- [x] S3-compatible uploads for product images
- [x] `Notification` model + Socket.IO gateway for order and vendor-order status
- [x] Structured logging and request ids
- [x] Vendor logo upload
- [x] End-to-end tests for notifications, uploads and the cache
- [x] Error tracking (Sentry)
- [x] A cleanup job for objects whose image row was deleted

### Done: payouts
- [x] Stripe Connect per vendor (Accounts v2), with the delivered vendor order as the payout unit
- [x] Platform commission and vendor statements

### Done: client
- [x] npm workspaces restructure (`apps/api`, `apps/web`, `packages/*`)
- [x] Next.js 16 storefront, customer, vendor and admin portals
- [x] Stripe Elements checkout

### Next
- [ ] Mobile app (React Native / Expo), with shared types in `packages/types`

### Later
- [ ] Batch and expiry tracking per variant: real for food, beverages and
      supplements, and a prerequisite for recalls
- [ ] `tsvector` product search to replace `ILIKE`
- [ ] Returns and refunds (reversing the shipment's transfer)

---

## Deployment

| Service | Purpose |
|---|---|
| Neon | Managed PostgreSQL |
| Railway / Render | NestJS API |
| Vercel | Next.js web app |
| Upstash / Redis Cloud | Managed Redis for the cache and BullMQ |
| Cloudflare R2 / AWS S3 | Product images |
| Resend | Transactional email |
| Stripe | Payments · Connect payouts |
| Sentry | Error tracking |

### Checklist

- [ ] Set all production environment variables
- [ ] `npx prisma migrate deploy` against the production database — never `db push`
- [ ] Point the Stripe webhook at the production URL and set `STRIPE_WEBHOOK_SECRET`
- [ ] Set `WEB_ORIGIN` on the API and `API_URL` / `NEXT_PUBLIC_API_URL` / `INTERNAL_API_SECRET` on the web app
- [ ] Leave `PAYMENTS_MODE` unset in production
- [ ] Set `REDIS_URL` — required before running more than one API instance
- [ ] Allow `PUT` from the frontend origin in the bucket's CORS rules, or browser
      uploads to the presigned URL will fail
- [ ] Verify the sending domain in Resend and set `MAIL_FROM` to it
- [ ] Make sure the WebSocket path `/notifications` is proxied with upgrade headers
- [ ] Seed the species list
- [ ] Approve the launch vendors, or the catalogue is empty
- [ ] Set `SENTRY_DSN`
- [ ] Point a Stripe webhook for `account.updated` at the API, so held payouts release when a vendor finishes onboarding
- [ ] Review the rate limits for production traffic

---

<div align="center">

**Nuvita** — nutrition and wellness commerce, for every species.

</div>
