# How the remaining roadmap was completed

When the client phase started, the README roadmap still had two backend
sections open, **Next: infrastructure leftovers** and **Then: payouts**, plus
the **Then: client** section itself. This document goes through each item:
what was built, the design decisions, and where the code is. The last section
lists what is still open.

| Roadmap item | Status | Where |
|---|---|---|
| Vendor logo upload | ✅ done | `vendors.service.ts` (`presignLogo`, `setLogo`, `removeLogo`) |
| E2E tests for notifications, uploads and the cache | ✅ done | `test/infrastructure.e2e-spec.ts` |
| Error tracking (Sentry) | ✅ done | `src/instrument.ts`, `catch-everything.filter.ts` |
| Cleanup job for orphaned objects | ✅ done | `uploads/storage-cleanup.*` |
| Stripe Connect per vendor | ✅ done | `src/payouts/` |
| Platform commission and vendor statements | ✅ done | `src/payouts/commission.ts`, `PayoutsService.statement` |
| npm workspaces restructure | ✅ done | root `package.json` |
| Next.js customer, vendor and admin portals | ✅ done | `apps/web` (Next.js **16**; see the tutorial) |
| Stripe Elements checkout | ✅ done | `apps/web/src/components/checkout/payment.tsx` |
| Mobile app (Expo) | ⏳ not started | still the next client item |
| Batch and expiry tracking, `tsvector` search, returns and refunds | ⏳ "Later" | unchanged |

---

## Infrastructure leftovers

### Vendor logo upload

`Vendor.logoKey` already existed with nothing writing it. The upload copies the
product-image flow exactly, because that flow already encodes the security
properties that matter:

1. **`POST /vendors/:id/logo/presign`** `{ mimeType, bytes }`. The API signs a
   PUT under `vendors/<id>/` with a random key. The signature pins the content
   type and exact length, so it can't be reused for a larger file or another
   type, and SVG is refused because it can carry script.
2. **The browser PUTs straight to the bucket.** File bytes never pass through
   the API.
3. **`PUT /vendors/:id/logo`** `{ key }`. The key must start with this vendor's
   prefix, so one vendor can't claim another's upload. The object must exist
   (`HeadObject`) before the row records it. The logo being replaced is
   deleted.

Reads resolve the key to `logoUrl` through `StorageService.displayUrl`: a CDN
URL when `S3_PUBLIC_BASE_URL` is set, otherwise a short-lived signed GET.

### E2E tests for notifications, uploads and the cache

`test/infrastructure.e2e-spec.ts` boots the real `AppModule` against the
throwaway Postgres and Redis (`npm run test:e2e:up`), and **listens on a real
port**, so a real `socket.io-client` can connect. Only `StorageService` is
replaced, by an in-memory object store, because a bucket isn't part of the
test stack.

| Area | What is proven |
|---|---|
| Cache | `GET /products` is served from Redis and dropped when a product is created; `GET /markets` is rebuilt when an admin adds a category |
| Notifications | A buyer's socket receives the push when a vendor accepts the order; the row is also in the REST inbox; a forged token is refused |
| Uploads | Presign returns a product-scoped key; confirming before the upload is a 400; after the upload the row is recorded with a URL; another product's key is refused; the vendor logo flow works end to end |

Redis survives `TRUNCATE`, so `beforeEach` bumps every cache namespace.
Without that, a previous run's cached navigation answered the next run. Writing
that test is what showed the need.

### Error tracking (Sentry)

- `src/instrument.ts` must be the **first** import in `main.ts`, because Sentry
  instruments modules as they load. Without `SENTRY_DSN` it does nothing, so
  development and tests send nothing.
- The global `CatchEveryFilter` reports status ≥ 500 inside
  `Sentry.withScope`, tagged with the request id from the request-id
  middleware and the user id. 4xx responses (validation, auth, not found) are
  the client's mistake and would only be noise.
- Request bodies and IP addresses aren't sent; bodies can hold passwords and
  addresses.
- Performance tracing is opt-in with `SENTRY_TRACES_SAMPLE_RATE`, because it
  costs quota on every request.

### Cleanup job for orphaned objects

Deleting one image already deletes its object, row first. Objects are still
left behind in three ways:

1. a product or vendor is deleted, and the database cascade removes its rows
   but can't reach the bucket;
2. an upload is signed and sent but never confirmed (presign → PUT → POST is
   three separate requests);
3. a delete whose object removal failed. The row is already gone, and the code
   deliberately doesn't fail the request over it.

`StorageCleanupService.run()` collects every referenced key (`ProductImage.key`
and `Vendor.logoKey`). It lists **only the API's own prefixes** (`products/`,
`vendors/`) and deletes what isn't referenced, but only objects **older than 24
hours**, so an upload between its PUT and its confirm is never touched.

Scheduling uses BullMQ's `upsertJobScheduler` on a new `maintenance` queue
(`STORAGE_CLEANUP_CRON`, default `30 3 * * *`). It's idempotent, so every API
instance can register it on boot and there's still exactly one schedule. It's
skipped when Redis or a bucket isn't configured.

`POST /admin/storage/cleanup` runs it on demand, and it's a **dry run by
default**: deleting needs an explicit `dryRun=false`.

---

## Payouts

### The money flow

```
buyer ──card──▶ Stripe (platform account)          one PaymentIntent per order
                     │
       vendor order DELIVERED  ─▶  settle()        commission fixed, payout due
                     │
          BullMQ "payouts" job ─▶  stripe.transfers.create ─▶ vendor's Connect account
```

This is Stripe's **separate charges and transfers** model, and it matches how
checkout already worked: the buyer pays the platform once for the whole
multi-vendor order. Each vendor is paid its own share, and only after **its**
part is delivered. A vendor who never ships is never paid. A refund of one
shipment would only ever involve that vendor's share.

### Commission (`src/payouts/commission.ts`)

```
commission = round(items subtotal × rate)
payout     = items subtotal − commission + delivery fee
```

- Commission is taken on **items only**. The delivery fee is the vendor's
  shipping cost, so it passes through to them in full.
- The rate is the vendor's own `commissionRate` (set by an admin), else
  `PLATFORM_COMMISSION_RATE`, else 12%.
- Rounding is applied once, to the commission, and the payout is the
  remainder. Commission and payout therefore always add back up to exactly what
  the buyer paid for that vendor's part.
- Rate, commission and payout are **written onto the vendor order at
  delivery**, so changing a vendor's rate later never rewrites history.

### Settlement

Settlement is triggered by the existing `VendorOrderStatusChanged` domain
event. It runs **after** the order transaction has committed, in the same
listener that sends notifications and emails, so a failure in it can never roll
back a delivery:

```ts
// order-events.listener.ts
if (event.to === 'DELIVERED') {
    await this.guard('vendor_order.delivered payout', () => this.payouts.settle(event.vendorOrderId));
}
```

`settle()` is idempotent. Its update is conditional on
`payoutStatus: 'NOT_DUE'`, so a replayed event can't settle twice or move a
`PAID` payout back to `PENDING`. The transfer job's id is `payout-<id>`, so
queueing twice is a no-op.

### The payout state machine

```
NOT_DUE ──delivered──▶ PENDING ──transfer ok──▶ PAID
                          │  ▲
            retries spent │  │ admin retry / account becomes ready
                          ▼  │
                        FAILED
```

`PENDING` covers two cases, and the UI tells them apart:

- **Transferring:** the vendor's account is ready, and the job will run.
- **Held:** the vendor hasn't finished Connect onboarding. The job returns
  `held` without calling Stripe, and the money stays safely in the platform
  balance.

`transfers.create` is called with `idempotencyKey: payout-<vendorOrderId>`. A
job retried after a network blip therefore gets Stripe's original answer back
instead of paying twice.

### Connect onboarding: Accounts v2

The first version created accounts with the v1 API
(`accounts.create({ type: 'express' })`). Against a real test key, Stripe
answered:

> Stripe no longer recommends Accounts v1 for new Connect integrations. Create
> connected accounts with POST /v2/core/accounts instead.

So onboarding uses **Accounts v2**:

- `stripe.v2.core.accounts.create`: `dashboard: 'express'`; the platform is
  responsible for fees and losses; the account is configured as a
  **recipient** requesting the `stripe_transfers` capability. That's exactly
  what's needed to receive transfers, and nothing more.
- `stripe.v2.core.accountLinks.create`: a one-time, Stripe-hosted onboarding
  page. Identity and bank details go to Stripe and never pass through the API.
  The return URL is `/vendor/payouts?onboarding=done` on `WEB_ORIGIN`.
- **Readiness** is the `stripe_transfers` capability being `active`. It's read
  live whenever the payouts page loads (`GET /vendors/:id/payouts/account`), so
  returning from onboarding shows the result without depending on a webhook.
  The v1 `account.updated` webhook is handled too.

When an account becomes ready, `applyTransferState` releases every payout held
for that vendor back into the queue.

### Statements

`GET /vendors/:id/statements?from=&to=` returns one line per **settled** vendor
order: items, delivery, commission rate and amount, payout, status, and when it
was paid. It also returns totals: sales, delivery, commission, payout, paid,
pending and failed. Orders not yet delivered aren't on a statement, because
nothing is owed on them yet. The vendor portal renders this as a table with a
date filter and CSV export.

The admin side, `GET /admin/payouts`, shows commission earned and payouts by
status across the platform.

### Admin controls

| Endpoint | Does |
|---|---|
| `PATCH /admin/vendors/:id/commission` `{ rate }` | Sets a vendor's rate (0–0.5) or clears it with `null`; applies to deliveries from now on |
| `POST /admin/vendors/:id/payouts/retry` | Moves `FAILED` back to `PENDING` and re-queues everything pending for the vendor |

---

## The client section

The client items are documented in full in
[web-tutorial.md](./web-tutorial.md). In summary:

- **Workspaces:** `api/` moved to `apps/api`, joined by `apps/web`, with one
  root lockfile. `packages/*` is declared but empty. Shared code will move
  there when a second consumer (the mobile app) needs it.
- **Portals:** the customer storefront and account, the vendor portal and the
  admin console. They're built on **Next.js 16** rather than the planned 15,
  because 15 now only gets backports.
- **Stripe Elements:** card details go from Stripe's iframe straight to
  Stripe. After confirmation, the browser asks the API to sync the
  PaymentIntent.

---

## Still open

These were not part of this round. Each has a clear starting point in the
current code:

- **Mobile app (Expo).** The API needs no changes: it's Bearer-only, sockets
  accept a token without an `Origin`, and rate limiting falls back to the
  device's IP. Move `apps/web/src/lib/types.ts` into `packages/types` (or
  generate it from `/api/docs-json`) so both clients share it.
- **Batch and expiry tracking per variant.** This would be a
  `Batch (lot, expiresAt, quantity)` under `ProductVariant`, decremented
  first-expiry-first-out at checkout. It's the prerequisite for recalls.
- **`tsvector` search.** `q` still uses `ILIKE` across name, brand and
  description. The replacement is a generated `tsvector` column with a GIN
  index.
- **Returns and refunds.** Payouts already make this tractable: refunding one
  shipment means refunding that vendor order's share and, when it was already
  `PAID`, reversing the transfer (`stripe.transfers.createReversal`).
- **Hosted database.** The three new migrations need `prisma migrate deploy`
  against Neon before the hosted API runs this code (see
  [backend-changes.md](./backend-changes.md#17-deploying-these-changes)).
