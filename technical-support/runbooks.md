# Runbooks

One runbook per recurring problem. Each starts from what the customer says and
walks the layers in order. Customer-facing wording is in
[macros.md](macros.md); escalation rules are in [escalation.md](escalation.md).

**Before any runbook:**
1. **Is it us?** Open **System status** (`/support/status`). If anything is
   red, it's probably not this one customer; see
   [Several customers, same problem](#several-customers-report-the-same-problem).
2. **Get the support reference.** Error pages and failed requests show one. In
   the API logs every request is one JSON line carrying that id, so finding it
   gives the exact request, its status, its duration, the user and the error:

   ```bash
   grep '5c1d8e3f' api.log          # the first 8 characters are enough
   ```

   An entry looks like:

   ```json
   {"id":"5c1d8e3f-…","method":"GET","path":"/api/v1/products/…","status":500,"ms":762,
    "userId":"…","error":"Database error ETIMEDOUT: …"}
   ```

   With Sentry configured (`SENTRY_DSN`), the same id is the `request_id` tag
   on the error event.

---

## Several customers report the same problem

1. **System status:** which check is red or amber?
   - **Database down or slow** → [Pages fail or load slowly](#pages-fail-until-reloaded-or-load-slowly).
   - **A queue shows failures** → emails or payouts aren't going out;
     escalate to engineering with the failed count.
2. Check what changed: a recent deploy, migration or config change. Most
   multi-customer incidents in this project's history followed a change (see
   [incidents.md](incidents.md)).
3. Raise one ticket to P1, escalate it to engineering, and link the others to
   it in internal notes. Reply to every affected customer with the same
   honest update; don't promise a time you don't control.

## The store is empty or every page errors after a deploy

*"The site shows nothing"* · *"Every page says something went wrong."*

1. The API log shows `500` on `/api/v1/markets` and `/api/v1/products` with
   `Invalid prisma… invocation`, and the column or table named doesn't exist.
2. The code expects a migration the database doesn't have. Check:
   ```bash
   cd apps/api && npx prisma migrate status
   ```
3. **Fix:** `npx prisma migrate deploy` against that database. The migrations
   only add things, so applying them is safe. Then restart the API.
4. **Prevention:** run `migrate deploy` as a release step, before the new code
   takes traffic. This happened for real: see incident NUV-INC-02.

## Pages fail until reloaded, or load slowly

*"Clicking a product doesn't load, then works when I click again."*

1. Find the reference, or a recent 500 in the log. Look at the `error` and `ms`
   fields.
2. **`ETIMEDOUT` after about 760ms:** new database connections are timing out.
   The database host has several addresses, and each connection attempt must
   finish within `DATABASE_CONNECT_ATTEMPT_MS` (default 3000). Raise it on a
   slow network. Incident NUV-INC-03.
3. **"Unable to start a transaction in the given time":** the connection pool
   is exhausted. Check `DATABASE_POOL_SIZE` (default 8). Against a distant
   hosted database, keep it small: opening many TLS connections at once times
   out.
4. **Database latency over 1500ms on System status:** the database is far away
   or busy. Pages will be slow but should not fail. Consider a database region
   nearer the users.
5. **Customer workaround:** reload. The web app already retries a failed read
   once before showing an error.

## "I paid but my order says awaiting payment"

**P1.** Money has left the customer's account.

1. **Orders lookup** with their `NV-` reference. Look at **Payments**:
   - **No payment attempt:** they never reached the card form. Send the
     *payment pending* macro; they finish with **Pay now** on the order page.
   - **`PENDING` with a Stripe `pi_…` id:** the card was confirmed but the
     result wasn't recorded. In Stripe's dashboard, search that PaymentIntent.
     If it **succeeded**, the order needs syncing: the customer reopening the
     order and paying again triggers `POST /payments/:orderId/sync`, which
     reads Stripe and marks the order paid **without charging again**. If
     unsure, escalate to Payments.
   - **`FAILED`:** the bank declined it. Nothing was taken; any amount the
     customer sees is a temporary authorisation that falls away.
2. Never ask for card numbers. Stripe ids and the last four digits are enough.

## "A vendor won't deliver to my address"

1. **Customers lookup** → their addresses. The checkout quote prices each
   vendor for the chosen address; a vendor with no delivery area covering that
   city shows *No delivery here*.
2. If another of their saved addresses is covered, tell them to choose it at
   checkout. Otherwise they remove that vendor's items and check out the rest.
3. Note the city in an internal note. If several customers ask for the same
   area, pass it to vendor operations.

## "Where is my order?"

1. **Orders lookup.** Each vendor's shipment has its own status:
   *Pending → Accepted → Shipped → Delivered*.
2. **One part delivered and another still pending** is normal: vendors ship
   separately. Use the *where is my shipment* macro.
3. A part stuck in **Accepted** for more than 2 working days, or **Shipped**
   for more than 5: escalate to vendor operations with the vendor name and
   order reference.

## "I can't sign in"

1. **Customers lookup.** Does the account exist under that exact email? A
   leading or trailing space and a different address are the usual causes.
2. **"Too many attempts":** sign-in is limited to 5 attempts a minute per
   visitor. Wait one minute.
3. Signed in, then **signed out again everywhere**: the refresh token was
   presented twice outside the 10-second grace window. That's treated as
   possible token theft, and every session ends. Ask them to sign in again. If
   it repeats on one device, escalate to Trust & safety.
4. The **signed-in devices** count on the customer view shows how many sessions
   are active.

## Vendor: "My payouts are on hold"

1. **Customers lookup** → **Storefronts**: is *payouts* `on` or `not set up
   (held)`?
2. **Held** means the vendor hasn't finished Stripe onboarding. Delivered
   orders are settled and waiting, not lost. They continue in **Vendor portal
   › Payouts & statements › Continue Stripe setup**. Payouts are released
   automatically when Stripe verifies the account.
3. A payout marked **failed**: an admin retries it (Admin › Vendors › *Retry
   payouts*). If it fails again, escalate to Payments.

## Vendor: "My photo won't upload"

1. **System status → File storage.** *Not configured* means uploads are
   switched off on this server: escalate to engineering.
2. The file must be JPEG, PNG, WebP or AVIF, under 5 MB. SVG is refused on
   purpose, because it can carry scripts.
3. *"Upload to storage failed"* from the browser usually means the bucket's
   CORS rules don't allow `PUT` from the store's address: escalate to
   engineering.

## "I'm not getting notifications or emails"

1. **In-app** notifications are always stored. Check the customer view's
   *Recent notifications*. If they're there but don't appear live, the browser
   isn't connecting to the notifications socket; the API's `WEB_ORIGIN` must
   include the store's address.
2. **Email:** System status → **Email queue**. Failures there are stuck emails:
   escalate to engineering with the count. Without Redis, emails aren't sent at
   all.

## The cart or menu looks broken

*"Part of the cart appears under the page."* This was a real layout bug
(incident NUV-INC-04), fixed in `00c598f`. If it comes back, get the browser,
the screen size and a screenshot, and escalate to engineering. Ask the
customer to try the cart page (`/cart`), which isn't affected.
