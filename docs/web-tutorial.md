# Building the Nuvita web app: a step-by-step tutorial

This tutorial rebuilds `apps/web` from an empty folder. It's written so you can
follow it to recreate the app, or read it to understand why each piece is
shaped the way it is. Every step names the real files, so you can open them
next to the text.

**What you end up with:** a Next.js 16 app with
- a storefront: home, categories with facets, search, product pages, vendor
  storefronts, cart and multi-vendor checkout;
- a customer account;
- a vendor portal;
- an admin console.

All four talk to the Nest API through a backend-for-frontend layer, so tokens
never reach browser JavaScript. The look and the UX come from the static
prototype in `nva/`.

---

## Contents

0. [Concepts first](#0-concepts-first)
1. [The workspace](#1-the-workspace)
2. [Scaffold the app](#2-scaffold-the-app)
3. [Rendering and caching: the one setting to change](#3-rendering-and-caching-the-one-setting-to-change)
4. [Port the design system](#4-port-the-design-system)
5. [The session layer (backend-for-frontend)](#5-the-session-layer-backend-for-frontend)
6. [Calling the API from the server](#6-calling-the-api-from-the-server)
7. [Calling the API from the browser](#7-calling-the-api-from-the-browser)
8. [The shell: layouts and route groups](#8-the-shell-layouts-and-route-groups)
9. [Home page](#9-home-page)
10. [The category listing: state in the URL](#10-the-category-listing-state-in-the-url)
11. [Product pages driven by product kind](#11-product-pages-driven-by-product-kind)
12. [Sign in and register with server actions](#12-sign-in-and-register-with-server-actions)
13. [Cart, quote and multi-vendor checkout](#13-cart-quote-and-multi-vendor-checkout)
14. [Payments: Stripe Elements and demo mode](#14-payments-stripe-elements-and-demo-mode)
15. [The customer account](#15-the-customer-account)
16. [Realtime notifications](#16-realtime-notifications)
17. [The vendor portal](#17-the-vendor-portal)
18. [The admin console](#18-the-admin-console)
19. [Loading, errors and not found](#19-loading-errors-and-not-found)
20. [Verifying it works](#20-verifying-it-works)
21. [Running and deploying](#21-running-and-deploying)

---

## 0. Concepts first

Five ideas carry the whole app. If they're clear, the code is easy to follow.

**Server Components by default.** In the App Router, a component runs on the
server unless its file starts with `'use client'`. Server Components can be
`async`, call the API directly and read cookies, and they send HTML rather than
JavaScript. Client Components are for interactivity: state, effects, event
handlers. The rule used everywhere here: **fetch on the server, interact on the
client.** A product card is a server component; only its heart and Add
buttons are client "islands" (`components/product-actions.tsx`).

**Backend-for-frontend (BFF).** The browser never talks to the Nest API. It
talks to the Next.js server, which holds the user's tokens in **httpOnly
cookies** and forwards requests to Nest with a Bearer header. Browser
JavaScript can't read httpOnly cookies, so an XSS bug can't steal a session. The
Nest API stays a plain Bearer-token API, the same one the future mobile app and
Swagger use.

**The URL is state.** Every filter on the shop page lives in the query string.
Changing a filter means navigating to a new URL, which the server renders. You
get shareable links, a working back button and no client-side filter store,
for free.

**Server actions for forms that change the session; client mutations for
everything else.** Sign-in, register, logout and opening a storefront must set
cookies, so they're server actions. Adding to cart or advancing an order are
`fetch` calls from client components to `/api/*`, followed by
`router.refresh()` or a TanStack Query invalidation.

**Integer cents everywhere.** The API stores money in minor units. The web app
never does arithmetic on dollars; `money(cents)` in `lib/format.ts` formats at
the last moment.

---

## 1. The workspace

The repo is an **npm workspace**: one root `package.json`, one lockfile, and
apps under `apps/`.

```json
// package.json (root)
{
  "name": "nuvita",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev:api": "npm run start:dev -w @nuvita/api",
    "dev:web": "npm run dev -w @nuvita/web"
  }
}
```

- `"private": true` is required for a workspace root, so it can never be
  published by accident.
- `-w @nuvita/web` runs a script *inside* that workspace, with its folder as the
  working directory.
- Dependencies are hoisted to the root `node_modules`. That's why the API's
  Jest and the web's Turbopack both find packages installed once.

## 2. Scaffold the app

From the repo root:

```bash
npx create-next-app@16.5.1 apps/web \
  --ts --tailwind --eslint --app --src-dir \
  --import-alias "@/*" --use-npm --skip-install --disable-git
npm install
```

- `--disable-git`: otherwise you get a git repo nested inside your repo.
- `--skip-install`: install from the root, so there's one lockfile.

Then, in `apps/web/package.json`, name the package `@nuvita/web` and pin the
port: `"dev": "next dev -p 3001"`. The API owns port 3000.

Add the runtime dependencies:

```bash
npm install -w @nuvita/web @tanstack/react-query socket.io-client \
  @stripe/stripe-js @stripe/react-stripe-js server-only
```

| Package | Why |
|---|---|
| `@tanstack/react-query` | Client-side cache for data that changes while you look at it: cart, notifications |
| `socket.io-client` | Realtime notifications |
| `@stripe/*` | The card form (Elements) |
| `server-only` | A build error if a server module (one that reads cookies or secrets) is ever imported into client code |

> **Next.js 16 differences you'll meet:** `middleware.ts` is now `proxy.ts`;
> `params` and `searchParams` are Promises (`await params`); the generated
> `PageProps<'/route'>` and `LayoutProps<'/route'>` types give you typed
> params; Turbopack is the default for dev and build.
> `node_modules/next/dist/docs/` holds the docs for the installed version.
> Read them when something doesn't match what you remember.

## 3. Rendering and caching: the one setting to change

The 16.5 scaffold enables **Cache Components** (`cacheComponents: true`). In
that model, any page that reads cookies or search params must do so inside a
`<Suspense>` boundary, or the build fails.

Almost every page here reads the session cookie. So `next.config.ts` turns
Cache Components **off** and uses the previous model:

- pages are rendered per request by default;
- individual `fetch` calls opt into caching with `next: { revalidate: n }`.

```ts
// next.config.ts
const nextConfig: NextConfig = { cacheComponents: false, /* turbopack css rule */ };
```

Public catalogue reads are cached for a few seconds and shared between
visitors (`publicApi` in step 6). Anything with a token is never cached.
That's a short, explicit rule, and the reason this model was chosen.

## 4. Port the design system

The prototype's design system is plain CSS in `nva/assets/css/app.css`:
tokens as CSS variables, plus component classes (`.btn`, `.panel`, `.pcard`,
`.chip`, `.drawer`…). Tailwind v4 is configured **in CSS**, so the port is:

1. Copy the `:root { --brand: … }` tokens as they are.
2. Map Tailwind's theme onto the same variables, so `bg-brand` and `.btn-primary`
   can never disagree:

   ```css
   /* src/app/globals.css */
   @import "tailwindcss";
   @theme inline {
     --color-brand: var(--brand);
     --color-ink-3: var(--ink-3);
     --font-display: var(--font-fraunces), Georgia, serif;
     --text-2xs: 0.6875rem;
     --container-shell: 1360px;   /* gives you max-w-shell */
   }
   ```

3. Put the component classes inside `@layer components { … }`. Unlayered CSS
   beats Tailwind's layered utilities, so without the layer a utility like
   `!aspect-[4/3]` couldn't override `.pcard-media`.

Fonts come from `next/font/google` in `app/layout.tsx`. It self-hosts them at
build time, so there's no request to Google at runtime. Each font exposes a CSS
variable that the theme references.

The prototype's icons (`core.js`, the `P` object) became one component,
`components/icon.tsx`, generated from the same path strings, so the icons are
identical.

> **A bug worth knowing:** closed drawers sit at `transform: translateX(100%)`,
> just off the right edge. A fixed-position element off the edge still widens
> the page in Chrome. The prototype avoided this by hiding closed drawers; here
> `html, body { overflow-x: clip; }` does it. `clip` is used rather than
> `hidden` because `hidden` creates a scroll container and breaks the sticky
> header.

## 5. The session layer (backend-for-frontend)

This is the heart of the app. Four files.

### 5.1 Cookies (`lib/cookies.ts`)

Two httpOnly cookies, `nv_at` (the access token) and `nv_rt` (the refresh
token), both `SameSite=Lax`, and `Secure` in production. `decodeJwt()` reads a
token's payload **without verifying it**. That's fine for deciding what UI to
show or when to refresh, because the API verifies the signature on every real
request.

### 5.2 Keeping tokens fresh (`src/proxy.ts`)

Server Components can't set cookies. So if a page render finds an expired
access token, it's too late to fix. `proxy.ts` (what used to be called
middleware) runs **before** every page, server action and `/api` call:

```ts
if (!fresh && refreshToken) {
    const result = await refresh(request, refreshToken);   // POST /auth/refresh
    // make the new token visible to THIS request...
    request.cookies.set(ACCESS_COOKIE, pair.access_token);
    const response = NextResponse.next({ request: { headers: request.headers } });
    // ...and send it to the browser for the next one
    response.cookies.set(ACCESS_COOKIE, pair.access_token, accessCookieOptions(...));
}
```

The two halves matter. `request.cookies.set` updates what the page about to
render sees; `response.cookies.set` updates the browser. It refreshes 30
seconds early, so a token never expires between the proxy and the API. A 401
from refresh clears both cookies.

The proxy also redirects signed-out visitors away from `/account`, `/checkout`,
`/vendor` and `/admin`. **Layouts check again** (`requireSession`), because a
matcher can drift and server actions are POSTs to whatever page they live on.

> **Why the API needed a grace window.** A page load fires several requests at
> once. When the access token expires, more than one of them can try to
> refresh with the same refresh token. The API used to treat the second as
> theft and sign the user out everywhere. It now honours a refresh token for 10
> seconds after its first use. See backend-changes.md, section 4.

### 5.3 The forwarder (`app/api/[...path]/route.ts`)

Client Components call `/api/cart`, `/api/products?...` and so on. One
catch-all route handler forwards them to `${API_URL}/api/v1/<path>`. It adds:

- `Authorization: Bearer <nv_at>` from the cookie;
- `x-client-ip` and `x-internal-secret`, so the API's rate limiter counts each
  visitor rather than this server (backend-changes.md, section 1).

It also refuses state-changing requests whose `Origin` isn't this host. Cookies
ride along on every same-site request, so this is the CSRF check.
`SameSite=Lax` blocks most cross-site POSTs already; this check covers the
rest.

It holds **no business logic**: the status and body pass through unchanged.

### 5.4 The socket token (`app/api/session/token/route.ts`)

WebSockets can't go through a route handler. The notifications socket connects
straight to the API, so it needs a token in its handshake. This route hands
the browser the **15-minute access token only**; the refresh token never
leaves its cookie.

## 6. Calling the API from the server

`lib/api.ts`:

```ts
export async function api<T>(path, { method, body, revalidate, auth = true }) { ... }
export function publicApi<T>(path, revalidate = 30) { return api<T>(path, { auth: false, revalidate }); }
```

- `api()` adds the token from the cookie and the visitor's IP, and throws
  `ApiError(status, message)`. Nest's validation errors (arrays of messages)
  become one readable sentence.
- `publicApi()` sends **no token** and caches the response for a few seconds.
  It's safe to share between visitors precisely because no token is involved.

`lib/data.ts` wraps the reads every page needs (`getMarkets`,
`getCurrentUser`, `getAddresses`) in React's `cache()`. The header, the page
and the footer can all ask for the markets, and the API is called once per
request.

`lib/session.ts`:
- `getSession()` decodes the access cookie into `{ userId, email, isAdmin, isVendor }`;
- `requireSession(next)` redirects to `/login?next=…` when signed out.

## 7. Calling the API from the browser

`lib/client.ts` is a tiny `fetch` wrapper around `/api${path}` that throws
`ClientApiError`.

`components/providers.tsx` sets up:
- a **TanStack Query** client;
- a toast region;
- a session context, filled by the root layout, so client components know who's
  signed in without fetching "who am I".

`lib/hooks.ts` holds the shared client behaviour:

| Hook | What it does |
|---|---|
| `useCart` | The server cart, cached under `['cart']` |
| `useAddToCart`, `useUpdateCartLine` | Mutations that invalidate the cart and the quote |
| `useWishlist`, `useRecentlyViewed` | Per-device lists in `localStorage`, read through `useSyncExternalStore`, so every component sees changes at once and server rendering is safe |

## 8. The shell: layouts and route groups

```
app/
  layout.tsx            fonts, providers, session      ← every page
  (shop)/layout.tsx     header + footer                ← storefront and account
  (auth)/layout.tsx     two-panel sign-in layout       ← /login, /register
  vendor/layout.tsx     dashboard shell, vendor nav
  admin/layout.tsx      dashboard shell, admin nav
```

A folder in parentheses is a **route group**: it shares a layout without
adding a URL segment. `(shop)/cart/page.tsx` is `/cart`.

The header (`components/shell/site-header.tsx`) is a server component that
receives the markets, the user and the default address. Its interactive parts
are client components:
- `MegaNav`: hover, click and Escape behaviour; featured categories promoted to
  the row;
- `SearchBox`: an ARIA combobox with debounced suggestions from
  `/api/products?q=`;
- `HeaderActions`: account menu, notification bell, cart drawer;
- `MobileNav`: the menu drawer and full-screen search.

## 9. Home page

`(shop)/page.tsx` is one async server component. It fires its reads in
parallel with `Promise.all`:

- markets
- deals (`deals=true`)
- best sellers (`sortBy=soldCount`)
- top rated
- two market collections
- vendors

Then it renders the prototype's sections in order: market mosaic, category
rail, delivery panel, offers, top rated and trending, collections, featured
vendors, recently viewed, trust strip and newsletter.

The mosaic and rails come straight from the API's markets tree. Adding a
market in the admin console adds a tile. "Recently viewed" is a client
component, because it reads `localStorage`.

## 10. The category listing: state in the URL

`(shop)/shop/page.tsx` serves **every** listing:

```
/shop?market=pets
/shop?category=poultry
/shop?category=poultry&attrs=bird:Layers&min=10&sort=price-asc
/shop?q=dog+food
/shop?deals=1
```

`components/shop/params.ts` converts the URL into API parameters (dollars to
cents, the sort name to `sortBy`/`order`). `shopHref(search, changes)` builds
the next URL and **resets to page 1** on any filter change, so a narrower
filter can't land past the last page.

The page makes three reads:
1. `GET /categories/by-slug/:slug`: breadcrumbs, children and siblings, and
   **the category's filters**;
2. `GET /products?…`: the page of results;
3. `GET /products/facets?…`: counts per filter value, computed over the scope
   **without** the facet filters themselves. Otherwise ticking "Organic"
   would make every other dietary option show zero.

The sidebar (`components/shop/filters.tsx`) is a client component. Every
control navigates inside `useTransition`, so the old results stay on screen,
dimmed, until the new ones arrive. On phones the same component renders in a
drawer.

## 11. Product pages driven by product kind

The prototype changes the product page with the kind of product. Pet food
shows guaranteed analysis and a feeding guide; a vet product shows dosage and
withdrawal periods. The API stores `kind` and a `details` JSON.
`components/product/sections.tsx` holds the same template table as the
prototype:

```ts
const TEMPLATES: Record<ProductKind, [Key, string][]> = {
    PETFOOD: [['overview', 'Overview'], ['composition', 'Composition'], ['analysis', 'Guaranteed analysis'], ['feeding', 'Feeding guide']],
    VET:     [['overview', 'Overview'], ['composition', 'Active ingredients'], ['dosage', 'Dosage & administration'], ['withdrawal', 'Withdrawal periods'], ['specs', 'Product information']],
    // ...
};
```

Sections with nothing to say are skipped. The buy box (`buy-box.tsx`) is the
client part: variant chips, quantity, volume pricing tiers, stock and Rx
notices, and add to cart.

The page also emits `Product` structured data (JSON-LD) for search engines.

## 12. Sign in and register with server actions

`lib/actions/auth.ts` (`'use server'`):

```ts
export async function login(_state: AuthState, form: FormData): Promise<AuthState> {
    await storeTokens(await api<TokenPair>('/auth/login', { method: 'POST', body: { email, password }, auth: false }));
    redirect(safeNext(form.get('next')));
}
```

The form (`components/auth-form.tsx`) uses React's `useActionState`. It works
without JavaScript, shows pending state, and keeps the typed email after an
error.

`safeNext()` only accepts same-site paths. An attacker's
`?next=https://evil.example` can't turn the login page into an open redirect.

Logout revokes the refresh token at the API too, so a copied cookie stops
working.

## 13. Cart, quote and multi-vendor checkout

One order is split into **one shipment per vendor**, and each vendor prices
delivery to your address. The page needs the same split before the order
exists, so the API has `GET /cart/quote?addressId=`
(backend-changes.md, section 7).

- `components/checkout/shipments.tsx` renders one panel per vendor group:
  its items, its delivery fee, or a warning that it doesn't deliver to this
  address, and any stock problems.
- `cart-view.tsx` and `checkout.tsx` fetch the quote with TanStack Query,
  keyed by address. Switching the address re-prices every shipment.
- **Place order** calls `POST /orders`. The API recomputes everything inside
  one transaction, so the quote is only ever a preview.

Try the seeded tour: sign in as `jordan@nuvita.test`. The cart has Ridgeway
(Fresno), which doesn't deliver to the Oakland address. Choose **Ranch** and it
does.

## 14. Payments: Stripe Elements and demo mode

`components/checkout/payment.tsx` picks a mode from `GET /payments/config`:

| Mode | When | What the buyer sees |
|---|---|---|
| `stripe` | API has a secret key, web has `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe's Payment Element |
| `demo` | API has `PAYMENTS_MODE=demo` (never in production) | One "Pay (demo)" button |
| `disabled` | neither | The order is placed and waits for payment |

In card mode:

1. `POST /payments/create-intent` returns the `clientSecret`.
2. `<Elements>` and `<PaymentElement>` render Stripe's iframe. Card numbers
   never touch this app.
3. `stripe.confirmPayment({ redirect: 'if_required' })` confirms the card.
4. `POST /payments/:orderId/sync` asks the API to read the result from Stripe
   immediately rather than wait for the webhook.

## 15. The customer account

`(shop)/account/*` shares the store header and adds a side nav.

| Page | What it shows |
|---|---|
| Orders | List of orders |
| Order detail | A **tracking timeline per vendor shipment**, pay now or cancel for pending orders, and a **Review** button on delivered items |
| Reviews | Products from delivered orders not yet reviewed (`/reviews/pending`) |
| Addresses | A client address book |
| Notifications, Saved items, Profile | As named |

## 16. Realtime notifications

`components/shell/notification-bell.tsx`:

1. Fetches `/api/session/token`.
2. Connects with
   `io(`${NEXT_PUBLIC_API_URL}/notifications`, { auth: { token } })`.
3. On `notification`, invalidates the TanStack Query notification keys and
   shows a toast with a link to the order.
4. On `unauthorized` (the token expired), fetches a fresh token and
   reconnects.

The API only accepts browser origins listed in `WEB_ORIGIN`.

## 17. The vendor portal

`app/vendor/layout.tsx`:
- requires a session;
- loads `/vendors/mine`;
- if there's no storefront, renders **onboarding** (`components/vendor/onboarding.tsx`)
  instead of the page;
- otherwise renders `DashShell`: the prototype's dark sidebar, plus a drawer on
  phones.

A user can own several storefronts. The active one is kept in an httpOnly
cookie (`nv_vendor`, `lib/vendor.ts`) and chosen with a switcher.

After creating a storefront, the server action **swaps the token pair**. The
old access token still says `isVendor: false`, and vendor-only routes read that
claim.

| Page | Built from |
|---|---|
| Dashboard | `/vendors/:id/stats`: KPIs, `AreaChart` (dependency-free SVG with a table fallback), pipeline, best sellers, low stock |
| Orders | Tabs by status; forward-only actions matching the API's state machine; detail drawer with the commission split; CSV pick list |
| Products | List plus `ProductEditor`: category picker across markets, **attributes driven by the chosen category's filters**, kind-specific detail tables (`RowsEditor`), options with per-option stock, direct-to-bucket photo upload (presign → PUT → confirm) |
| Delivery areas | Country, state, city, fee, free-over threshold; the most specific area wins |
| Payouts | Stripe Connect onboarding button, statement with date filter, CSV export |
| Storefront | Profile, brand colour, cover image, logo upload |

## 18. The admin console

`app/admin/layout.tsx` returns **404** to non-admins rather than 403, so the
console's existence isn't advertised.

| Page | Purpose |
|---|---|
| Overview | Gross sales chart, commission earned, payout totals, queues needing attention, latest orders |
| Orders | Every order by status |
| Vendors & payouts | Approve or revoke, per-vendor commission rate, retry payouts |
| Markets & categories | Edit categories, add subcategories, and edit **shopper filters** as one line per facet: `Dietary: Organic, Vegan` |
| Species | Approve vendor suggestions or merge duplicates |
| Users | All accounts |

## 19. Loading, errors and not found

- `loading.tsx` files show skeletons while a server component's data loads:
  the shop, product page and portals.
- `(shop)/error.tsx` replaces only the page body when a render fails, keeping
  the header.
- `app/not-found.tsx` handles 404s.

## 20. Verifying it works

```bash
npx tsc --noEmit -p apps/web          # types
npm run lint:web                      # lint (one deliberate warning, explained in lib/client.ts)
npm run build:web                     # production build: every route compiles
```

During development, the flows were checked in a real browser with Playwright:
- sign in → cart (an undeliverable vendor flagged) → checkout (switch address,
  remove an out-of-stock line) → demo payment → order page, where a live
  notification arrived;
- every vendor and admin page loaded with no page errors or 5xx responses;
- desktop and 390px phone layouts.

## 21. Running and deploying

**Locally:**

```bash
npm run stack:up                       # Postgres + Redis in Docker
cp apps/api/.env.example apps/api/.env  # set DATABASE_URL to the local stack, JWT secrets, PAYMENTS_MODE=demo
npm run db:migrate && npm run db:seed
cp apps/web/.env.example apps/web/.env.local
npm run dev:api                        # http://localhost:3000
npm run dev:web                        # http://localhost:3001
```

**Deploying:**

- **Web on Vercel**, with these environment variables:
  - `API_URL` (the API's private or public URL)
  - `NEXT_PUBLIC_API_URL` (public, for the socket)
  - `INTERNAL_API_SECRET` (the same value as the API's)
  - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- **API:**
  - set `WEB_ORIGIN` to the web app's URL;
  - leave `PAYMENTS_MODE` unset;
  - run `prisma migrate deploy`.

The session cookies are `Secure` in production, so the web app must be served
over HTTPS.
