// Seeds the reference data every environment needs (species), and - on an empty
// catalogue - a complete demo marketplace: markets, categories, vendors with
// delivery zones, products with variants and photos, demo accounts, two months
// of order history, reviews and notifications.
//
//   npx prisma db seed                 run it (safe to repeat: it will not duplicate)
//   npx prisma migrate reset --force   wipe the database and seed from scratch
//
// Demo accounts all use the password below. Never run the demo part against a
// production database: it is skipped there unless SEED_DEMO=true is set on purpose.
import { PrismaClient, Prisma } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { ProductKind, Segment, VendorOrderStatus, OrderStatus, NotificationType } from '../generated/prisma/enums';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as path from 'path';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

export const DEMO_PASSWORD = 'nuvita-demo';

const SPECIES: { name: string; slug: string; segment: Segment }[] = [
    { name: 'Dog',     slug: 'dog',     segment: Segment.PET },
    { name: 'Cat',     slug: 'cat',     segment: Segment.PET },
    { name: 'Bird',    slug: 'bird',    segment: Segment.POULTRY },
    { name: 'Chicken', slug: 'chicken', segment: Segment.POULTRY },
    { name: 'Fish',    slug: 'fish',    segment: Segment.AQUACULTURE },
    { name: 'Rabbit',  slug: 'rabbit',  segment: Segment.LIVESTOCK },
    { name: 'Cattle',  slug: 'cattle',  segment: Segment.LIVESTOCK },
    { name: 'Goat',    slug: 'goat',    segment: Segment.LIVESTOCK },
    { name: 'Sheep',   slug: 'sheep',   segment: Segment.LIVESTOCK },
    { name: 'Pig',     slug: 'pig',     segment: Segment.LIVESTOCK },
    { name: 'Horse',   slug: 'horse',   segment: Segment.LIVESTOCK },
    { name: 'Camel',   slug: 'camel',   segment: Segment.LIVESTOCK },
    { name: 'Donkey',  slug: 'donkey',  segment: Segment.LIVESTOCK },
];

// ---------------------------------------------------------------- catalogue file
interface Catalog {
    markets: { slug: string; name: string; shortName: string; blurb: string; icon: string; imageUrl: string; position: number }[];
    categories: { slug: string; name: string; market: string; position: number; description: string; imageUrl: string; featured: boolean; filters: unknown; subs: string[] }[];
    zones: Record<string, { name: string; state: string; cities: string[] }>;
    vendors: { key: string; name: string; tagline: string; city: string; approved: boolean; brandColor: string; coverImageUrl: string; zones: string[]; fee: number; freeAbove: number | null; description: string }[];
    products: {
        key: string; name: string; brand: string; vendor: string; category: string; sub: string; kind: string;
        price: number; compareAtPrice: number | null; unit: string | null; stock: number; badges: string[];
        attributes: Record<string, string[]>; details: Record<string, unknown>; description: string;
        requiresPrescription: boolean; coldChain: boolean; segments: Segment[]; species: string[];
        images: string[]; variants: { name: string; price: number }[]; popularity: number; rating: number;
    }[];
    reviewPool: { name: string; loc: string; rating: number; title: string; body: string }[];
}

const slugify = (value: string) =>
    value.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');

// Deterministic randomness, so every reseed produces the same demo history
function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const random = rng(20261210);
const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)];
const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const daysAgo = (days: number, hour = between(7, 21)) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - days);
    d.setUTCHours(hour, between(0, 59), 0, 0);
    // "today" must not land later than now
    const now = Date.now();
    return d.getTime() > now ? new Date(now - between(5, 240) * 60000) : d;
};

const OWNER_NAMES: Record<string, string> = {
    greenhollow: 'Hannah Whitlock', northline: 'Theo Marsh', vitalis: 'Inez Calder', pawsfield: 'Rafael Ortiz',
    ridgeway: 'Wade Kessler', meridian: 'Dr. Lena Park', terra: 'Silas Moreno', corvel: 'Grace Lindqvist',
    sunrise: 'Elena Duarte', bluewater: 'Kofi Mensah', fieldline: 'Bram Holloway',
};
const SHOPPERS = [
    ['Dana Reyes', 'Oakland'], ['Marcus Thompson', 'Fresno'], ['Priya Shah', 'Berkeley'], ['Sam Okafor', 'Petaluma'],
    ['Lucia Romero', 'San Jose'], ['Henry Walsh', 'Sacramento'], ['Mei Tanaka', 'San Francisco'], ['Owen Brooks', 'Modesto'],
    ['Aisha Bello', 'Davis'], ['Caleb Foster', 'Santa Rosa'], ['Nora Lindgren', 'Stockton'], ['Diego Alvarez', 'Merced'],
    ['Ruth Adeyemi', 'Palo Alto'], ['Felix Byrne', 'Napa'], ['Zara Malik', 'Visalia'], ['Ivan Petrov', 'Portland'],
];

async function seedSpecies() {
    for (const species of SPECIES) {
        // upsert, not create: the seed has to be safe to run twice
        await prisma.species.upsert({
            where: { slug: species.slug },
            update: { name: species.name, segment: species.segment },
            create: { ...species, isApproved: true },
        });
    }
    console.log(`seeded ${SPECIES.length} species`);
}

async function seedDemo() {
    if (await prisma.market.count()) {
        console.log('demo catalogue already present - skipping (npx prisma migrate reset --force to start over)');
        return;
    }

    const catalog: Catalog = JSON.parse(
        fs.readFileSync(path.join(__dirname, 'seed-data', 'catalog.json'), 'utf8'),
    );
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

    // One transaction for the whole demo: a failure part-way leaves the database
    // exactly as it was, instead of half a marketplace that blocks the next run.
    await prisma.$transaction(async (db) => {
        // ------------------------------------------------------------ people
        const admin = await db.user.create({
            data: { email: 'admin@nuvita.test', name: 'Avery Admin', passwordHash, isAdmin: true },
        });
        const jordan = await db.user.create({
            data: { email: 'jordan@nuvita.test', name: 'Jordan Ellison', passwordHash, createdAt: daysAgo(280) },
        });
        const shoppers: { id: string; email: string }[] = [];
        for (const [name] of SHOPPERS) {
            shoppers.push(await db.user.create({
                data: { email: `${slugify(name).replace(/-/g, '.')}@nuvita.test`, name, passwordHash, createdAt: daysAgo(between(20, 400)) },
            }));
        }

        // ------------------------------------------------------------ markets + categories
        const marketId = new Map<string, string>();
        for (const { key: _key, ...m } of catalog.markets as (Catalog['markets'][number] & { key?: string })[]) {
            const market = await db.market.create({ data: m });
            marketId.set(m.slug, market.id);
        }

        const categoryId = new Map<string, string>(); // "groceries" and "groceries/Bakery"
        for (const c of catalog.categories) {
            const root = await db.category.create({
                data: {
                    name: c.name, slug: c.slug, description: c.description, imageUrl: c.imageUrl,
                    position: c.position, featured: c.featured, filters: c.filters as Prisma.InputJsonValue,
                    marketId: marketId.get(c.market),
                },
            });
            categoryId.set(c.slug, root.id);
            for (const [i, sub] of c.subs.entries()) {
                const child = await db.category.create({
                    data: { name: sub, slug: `${c.slug}-${slugify(sub)}`, position: i, parentId: root.id },
                });
                categoryId.set(`${c.slug}/${sub}`, child.id);
            }
        }

        // ------------------------------------------------------------ vendors + zones
        const vendorByKey = new Map<string, { id: string; ownerId: string; name: string; zones: string[] }>();
        for (const v of catalog.vendors) {
            const owner = await db.user.create({
                data: { email: `${v.key}@nuvita.test`, name: OWNER_NAMES[v.key] ?? v.name, passwordHash, isVendor: true, createdAt: daysAgo(between(300, 700)) },
            });
            const vendor = await db.vendor.create({
                data: {
                    name: v.name, slug: slugify(v.name), description: v.description, tagline: v.tagline, city: v.city,
                    brandColor: v.brandColor, coverImageUrl: v.coverImageUrl, ownerId: owner.id,
                    isApproved: v.approved, approvedAt: v.approved ? daysAgo(between(200, 600)) : null,
                    createdAt: daysAgo(between(250, 650)),
                },
            });
            // one city-level zone per city served: the resolver's most specific match
            for (const zoneKey of v.zones) {
                const zone = catalog.zones[zoneKey];
                for (const city of zone.cities) {
                    await db.deliveryZone.create({
                        data: { vendorId: vendor.id, name: `${zone.name} · ${city}`, country: 'US', state: zone.state, city, fee: v.fee, freeAbove: v.freeAbove },
                    });
                }
            }
            vendorByKey.set(v.key, { id: vendor.id, ownerId: owner.id, name: v.name, zones: v.zones });
        }

        // ------------------------------------------------------------ products
        const species = await db.species.findMany({ select: { id: true, slug: true } });
        const speciesId = new Map(species.map((s) => [s.slug, s.id]));

        type SeededProduct = { id: string; vendorKey: string; name: string; price: number; rating: number; popularity: number; variants: { id: string; name: string; price: number }[] };
        const products: SeededProduct[] = [];
        for (const p of catalog.products) {
            const vendor = vendorByKey.get(p.vendor)!;
            const created = await db.product.create({
                data: {
                    name: p.name, slug: slugify(p.name), description: p.description, brand: p.brand,
                    price: p.price, compareAtPrice: p.compareAtPrice, unit: p.unit, kind: p.kind as ProductKind,
                    badges: p.badges, attributes: p.attributes as Prisma.InputJsonValue, details: p.details as Prisma.InputJsonValue,
                    requiresPrescription: p.requiresPrescription, coldChain: p.coldChain,
                    stock: p.stock, segments: p.segments, vendorId: vendor.id,
                    categoryId: categoryId.get(`${p.category}/${p.sub}`) ?? categoryId.get(p.category),
                    species: { connect: p.species.filter((s) => speciesId.has(s)).map((s) => ({ id: speciesId.get(s)! })) },
                    // keys are unique; two products may share a photo, so tag each use of it
                    images: { create: p.images.map((url, position) => ({ key: `${url}&nv=${p.key}-${position}`, alt: p.name, position })) },
                    createdAt: daysAgo(between(40, 300)),
                },
            });
            const variants: { id: string; name: string; price: number }[] = [];
            for (const v of p.variants) {
                variants.push(await db.productVariant.create({
                    data: { productId: created.id, name: v.name, price: v.price, stock: Math.max(p.stock, 12), sku: `${p.key.toUpperCase()}-${slugify(v.name).toUpperCase()}`.slice(0, 60) },
                }));
            }
            products.push({ id: created.id, vendorKey: p.vendor, name: p.name, price: p.price, rating: p.rating, popularity: p.popularity, variants });
        }

        // ------------------------------------------------------------ addresses
        const zoneOfCity = new Map<string, { key: string; state: string }>();
        for (const [key, zone] of Object.entries(catalog.zones)) for (const city of zone.cities) zoneOfCity.set(city, { key, state: zone.state });

        const jordanHome = await db.address.create({
            data: { userId: jordan.id, label: 'Home', line1: '2140 Lakeshore Ave', line2: 'Apt 3B', city: 'Oakland', state: 'CA', postalCode: '94606', country: 'US', phone: '(510) 555-0142', isDefault: true },
        });
        const jordanRanch = await db.address.create({
            data: { userId: jordan.id, label: 'Ranch', line1: '7700 Bodega Ave', city: 'Petaluma', state: 'CA', postalCode: '94952', country: 'US', phone: '(510) 555-0142' },
        });
        const shopperAddress = new Map<string, { id: string; city: string; state: string }>();
        for (const [i, shopper] of shoppers.entries()) {
            const city = SHOPPERS[i][1];
            const state = zoneOfCity.get(city)!.state;
            const address = await db.address.create({
                data: { userId: shopper.id, label: 'Home', line1: `${between(100, 9800)} ${pick(['Oak', 'Mission', 'Valley', 'Ridge', 'Cedar', 'Harbor'])} ${pick(['St', 'Ave', 'Rd', 'Way'])}`, city, state, postalCode: String(between(93200, 97300)), country: 'US', isDefault: true },
            });
            shopperAddress.set(shopper.id, { id: address.id, city, state });
        }

        // ------------------------------------------------------------ order history
        const approvedVendorKeys = catalog.vendors.filter((v) => v.approved).map((v) => v.key);
        const productsOf = (vendorKey: string) => products.filter((p) => p.vendorKey === vendorKey);
        const feeFor = (vendorKey: string, subtotal: number) => {
            const v = catalog.vendors.find((x) => x.key === vendorKey)!;
            return v.freeAbove !== null && subtotal >= v.freeAbove ? 0 : v.fee;
        };
        // popular products get bought more, as in a real shop
        const weightedPick = (items: SeededProduct[]) => {
            const total = items.reduce((n, p) => n + p.popularity, 0);
            let r = random() * total;
            for (const p of items) { r -= p.popularity; if (r <= 0) return p; }
            return items[items.length - 1];
        };

        const sold = new Map<string, number>();
        const delivered: { buyerId: string; productId: string; at: Date }[] = [];

        interface Line { product: SeededProduct; variant?: { id: string; name: string; price: number }; quantity: number }
        async function createOrder(buyerId: string, address: { id: string; city: string; state: string }, plan: { vendorKey: string; lines: Line[]; status: VendorOrderStatus }[], placedAt: Date) {
            const groups = plan.map((g) => {
                const subtotal = g.lines.reduce((n, l) => n + (l.variant?.price ?? l.product.price) * l.quantity, 0);
                return { ...g, subtotal, fee: feeFor(g.vendorKey, subtotal) };
            });
            const itemsTotal = groups.reduce((n, g) => n + g.subtotal, 0);
            const deliveryTotal = groups.reduce((n, g) => n + g.fee, 0);

            const live = groups.filter((g) => g.status !== 'CANCELLED');
            const status: OrderStatus = live.length === 0 ? 'CANCELLED'
                : live.every((g) => g.status === 'DELIVERED') ? 'DELIVERED'
                : live.every((g) => g.status === 'SHIPPED' || g.status === 'DELIVERED') ? 'SHIPPED'
                : 'PAID';

            const addressRow = await db.address.findUniqueOrThrow({ where: { id: address.id } });
            const order = await db.order.create({
                data: {
                    buyerId, status, itemsTotal, deliveryTotal, total: itemsTotal + deliveryTotal, shippingAddressId: address.id,
                    shippingSnapshot: { label: addressRow.label, line1: addressRow.line1, line2: addressRow.line2, city: addressRow.city, state: addressRow.state, postalCode: addressRow.postalCode, country: addressRow.country, phone: addressRow.phone },
                    createdAt: placedAt,
                },
            });
            if (status !== 'CANCELLED') {
                await db.payment.create({
                    data: { orderId: order.id, stripePaymentIntentId: `seed_${order.id}`, amount: order.total, status: 'SUCCEEDED', createdAt: placedAt },
                });
            }
            for (const g of groups) {
                const vendor = vendorByKey.get(g.vendorKey)!;
                // delivered parts are settled as the live code would: 12% on items,
                // delivery passed through. Older ones were paid out; recent ones are
                // held because no demo vendor has finished Stripe onboarding.
                const isDelivered = g.status === 'DELIVERED';
                const commission = isDelivered ? Math.round(g.subtotal * 0.12) : 0;
                const paidOut = isDelivered && Date.now() - placedAt.getTime() > 10 * 86400000;
                const vendorOrder = await db.vendorOrder.create({
                    data: {
                        orderId: order.id, vendorId: vendor.id, status: g.status, subtotal: g.subtotal, deliveryFee: g.fee,
                        createdAt: placedAt, updatedAt: placedAt,
                        ...(isDelivered ? {
                            commissionRate: 0.12, commissionAmount: commission, payoutAmount: g.subtotal - commission + g.fee,
                            payoutStatus: paidOut ? 'PAID' as const : 'PENDING' as const,
                            ...(paidOut ? { paidOutAt: new Date(placedAt.getTime() + 8 * 86400000) } : {}),
                        } : {}),
                    },
                });
                if (paidOut) {
                    await db.vendorOrder.update({ where: { id: vendorOrder.id }, data: { stripeTransferId: `seed_tr_${vendorOrder.id}` } });
                }
                for (const l of g.lines) {
                    await db.orderItem.create({
                        data: {
                            orderId: order.id, vendorOrderId: vendorOrder.id, productId: l.product.id, vendorId: vendor.id,
                            variantId: l.variant?.id ?? null, productName: l.product.name, variantName: l.variant?.name ?? null,
                            quantity: l.quantity, unitPrice: l.variant?.price ?? l.product.price, createdAt: placedAt,
                        },
                    });
                    if (g.status !== 'CANCELLED') sold.set(l.product.id, (sold.get(l.product.id) ?? 0) + l.quantity);
                    if (status === 'DELIVERED') delivered.push({ buyerId, productId: l.product.id, at: placedAt });
                }
            }
            return order;
        }

        const lineFor = (product: SeededProduct): Line => ({
            product,
            variant: product.variants.length ? pick(product.variants) : undefined,
            quantity: between(1, product.price > 15000 ? 1 : 3),
        });

        for (let i = 0; i < 170; i++) {
            const age = Math.floor(Math.pow(random(), 1.3) * 62); // more recent orders than old ones
            const buyer = pick(shoppers);
            const address = shopperAddress.get(buyer.id)!;
            const zone = zoneOfCity.get(address.city)!.key;
            const serving = approvedVendorKeys.filter((k) => vendorByKey.get(k)!.zones.includes(zone));
            const vendorKeys = [...new Set(Array.from({ length: between(1, 3) }, () => pick(serving)))];

            const plan = vendorKeys.map((vendorKey) => {
                const lines = new Map<string, Line>();
                for (let n = between(1, 3); n > 0; n--) {
                    const line = lineFor(weightedPick(productsOf(vendorKey)));
                    lines.set(`${line.product.id}:${line.variant?.id ?? ''}`, line);
                }
                const status: VendorOrderStatus = random() < 0.04 ? 'CANCELLED'
                    : age >= 6 ? 'DELIVERED'
                    : age >= 3 ? pick(['SHIPPED', 'DELIVERED', 'SHIPPED'] as VendorOrderStatus[])
                    : age >= 1 ? pick(['ACCEPTED', 'SHIPPED'] as VendorOrderStatus[])
                    : pick(['PENDING', 'ACCEPTED'] as VendorOrderStatus[]);
                return { vendorKey, lines: [...lines.values()], status };
            });
            await createOrder(buyer.id, address, plan, daysAgo(age));
        }

        // Jordan's own history, mirroring the prototype's account pages
        const byName = (needle: string) => products.find((p) => p.name.toLowerCase().includes(needle.toLowerCase()))!;
        const one = (needle: string, quantity = 1, variant?: string): Line => {
            const product = byName(needle);
            return { product, quantity, variant: variant ? product.variants.find((v) => v.name.startsWith(variant)) ?? product.variants[0] : product.variants[0] };
        };
        const ranch = { id: jordanRanch.id, city: 'Petaluma', state: 'CA' };
        const home = { id: jordanHome.id, city: 'Oakland', state: 'CA' };
        const pf = productsOf('pawsfield'); const gh = productsOf('greenhollow'); const vi = productsOf('vitalis');
        const rw = productsOf('ridgeway'); const me = productsOf('meridian');
        const jordanOrder1 = await createOrder(jordan.id, ranch, [
            { vendorKey: 'ridgeway', lines: [lineFor(rw[0]), lineFor(rw[1])], status: 'SHIPPED' },
            { vendorKey: 'meridian', lines: [lineFor(me[2] ?? me[0])], status: 'DELIVERED' },
        ], daysAgo(2));
        const jordanOrder2 = await createOrder(jordan.id, home, [
            { vendorKey: 'pawsfield', lines: [lineFor(pf[0]), lineFor(pf[pf.length - 1])], status: 'DELIVERED' },
            { vendorKey: 'greenhollow', lines: [one('eggs')], status: 'DELIVERED' },
        ], daysAgo(21));
        await createOrder(jordan.id, home, [
            { vendorKey: 'vitalis', lines: [lineFor(vi[1] ?? vi[0])], status: 'DELIVERED' },
        ], daysAgo(38));

        // a cart across four vendors, one of which does not deliver to Oakland -
        // the quote shows that group as undeliverable until the ranch address is chosen
        const cart = await db.cart.create({ data: { userId: jordan.id } });
        // in-stock products only: the demo cart should be checkout-ready at the ranch
            const stocked = (list: SeededProduct[]) => list.find((p) => (catalog.products.find((c) => c.key && c.name === p.name)?.stock ?? 0) > 0) ?? list[0];
            for (const line of [lineFor(gh[0]), lineFor(pf[1] ?? pf[0]), lineFor(stocked(vi)), lineFor(rw[2] ?? rw[0])]) {
            await db.cartItem.create({ data: { cartId: cart.id, productId: line.product.id, variantId: line.variant?.id ?? null, quantity: 1 } });
        }

        // ------------------------------------------------------------ reviews
        const reviewed = new Set<string>();
        for (const d of delivered) {
            if (d.buyerId === jordan.id) continue; // leave Jordan's purchases to review in the demo
            const key = `${d.productId}:${d.buyerId}`;
            if (reviewed.has(key) || random() > 0.6) continue;
            reviewed.add(key);
            const product = products.find((p) => p.id === d.productId)!;
            const sample = pick(catalog.reviewPool);
            // centred on the prototype's rating for the product, so the stars look familiar
            const rating = Math.max(2, Math.min(5, Math.round(product.rating + (random() - 0.6) * 1.6)));
            const at = new Date(d.at.getTime() + between(2, 9) * 86400000);
            await db.review.create({
                data: { productId: d.productId, authorId: d.buyerId, rating, comment: `${sample.title}. ${sample.body}`, createdAt: at < new Date() ? at : new Date() },
            });
        }

        // ------------------------------------------------------------ aggregates
        for (const product of products) {
            const aggregate = await db.review.aggregate({ where: { productId: product.id }, _avg: { rating: true }, _count: { _all: true } });
            await db.product.update({
                where: { id: product.id },
                data: {
                    soldCount: sold.get(product.id) ?? 0,
                    ratingAvg: Math.round((aggregate._avg.rating ?? 0) * 100) / 100,
                    ratingCount: aggregate._count._all,
                },
            });
        }

        // a vendor's species suggestion waiting in the admin review queue
        await db.species.create({
            data: { name: 'Alpaca', slug: 'alpaca', segment: 'LIVESTOCK', isApproved: false, suggestedById: vendorByKey.get('fieldline')!.ownerId },
        });

        // ------------------------------------------------------------ support desk
        // An agent, and a queue that shows every state a ticket can be in: an
        // unanswered P1, a breached P3, an escalation, a vendor question and a
        // resolved history for the response-time stats.
        const agent = await db.user.create({
            data: { email: 'support@nuvita.test', name: 'Sam Rivera', passwordHash, isSupport: true, createdAt: daysAgo(200) },
        });
        const minutesAgo = (m: number) => new Date(Date.now() - m * 60000);
        const shopper = (name: string) => shoppers[SHOPPERS.findIndex(([n]) => n === name)];
        const lastOrder = (buyerId: string) => db.order.findFirst({ where: { buyerId, status: 'DELIVERED' }, orderBy: { createdAt: 'desc' }, select: { id: true } });
        const due = (from: Date, minutes: number) => new Date(from.getTime() + minutes * 60000);
        const SLA = { P1: 60, P2: 240, P3: 1440, P4: 4320 } as const;

        type Seeded = {
            requester: { id: string }; subject: string; category: 'ORDER' | 'DELIVERY' | 'PAYMENT' | 'REFUND' | 'ACCOUNT' | 'VENDOR' | 'TECHNICAL' | 'OTHER';
            impact: 'BLOCKED' | 'DEGRADED' | 'QUESTION'; priority: keyof typeof SLA;
            status: 'NEW' | 'OPEN' | 'WAITING_ON_CUSTOMER' | 'ESCALATED' | 'RESOLVED' | 'CLOSED';
            openedMinutesAgo: number; orderId?: string; requestId?: string; escalatedTo?: 'ENGINEERING' | 'PAYMENTS' | 'VENDOR_OPERATIONS' | 'TRUST_AND_SAFETY';
            messages: { from: 'customer' | 'agent'; body: string; internal?: boolean; minutesAgo: number }[];
        };
        const danaOrder = await lastOrder(shopper('Dana Reyes').id);
        const ridgewayOwner = { id: vendorByKey.get('ridgeway')!.ownerId };
        const tickets: Seeded[] = [
            {
                requester: jordan, subject: 'Charged but my order still says awaiting payment', category: 'PAYMENT', impact: 'BLOCKED', priority: 'P1',
                status: 'NEW', openedMinutesAgo: 48, requestId: 'b7e2c9d1-4f6a-4c1e-9a2b-3d5f7e9a1c24',
                messages: [{ from: 'customer', minutesAgo: 48, body: 'I paid with my card and my bank shows the money taken, but the order page still says "Awaiting payment". The checkout showed an error with reference b7e2c9d1-4f6a-4c1e-9a2b-3d5f7e9a1c24.' }],
            },
            {
                requester: jordan, subject: "Ridgeway won't deliver to my home address", category: 'DELIVERY', impact: 'DEGRADED', priority: 'P2',
                status: 'WAITING_ON_CUSTOMER', openedMinutesAgo: 26 * 60,
                messages: [
                    { from: 'customer', minutesAgo: 26 * 60, body: 'My cart says Ridgeway Feed & Livestock does not deliver to Oakland. I need the mineral lick for the ranch. Is this a bug?' },
                    { from: 'agent', minutesAgo: 25 * 60, body: "Hi Jordan,\n\nNot a bug - each vendor ships its own part of an order, and Ridgeway doesn't deliver to Oakland yet. Your saved Ranch address in Petaluma is covered, though: choose it at checkout and the whole cart goes through.\n\nI've passed Oakland on to Ridgeway as a requested area." },
                ],
            },
            {
                requester: shopper('Priya Shah'), subject: 'Product page shows "Something went wrong"', category: 'TECHNICAL', impact: 'DEGRADED', priority: 'P3',
                status: 'NEW', openedMinutesAgo: 30 * 60, requestId: '5c1d8e3f-2a7b-4e90-b6c4-81f2a9d0e6b7',
                messages: [{ from: 'customer', minutesAgo: 30 * 60, body: 'Some product pages show "Something went wrong" the first time and work if I refresh. Reference 5c1d8e3f-2a7b-4e90-b6c4-81f2a9d0e6b7. Chrome on Windows.' }],
            },
            {
                requester: shopper('Dana Reyes'), subject: 'Feed bag arrived torn', category: 'ORDER', impact: 'DEGRADED', priority: 'P2',
                status: 'ESCALATED', escalatedTo: 'VENDOR_OPERATIONS', openedMinutesAgo: 5 * 60, orderId: danaOrder?.id,
                messages: [
                    { from: 'customer', minutesAgo: 5 * 60, body: 'One of the bags in my last order arrived torn and about a third of it spilled in the box. Photo attached to my email.' },
                    { from: 'agent', minutesAgo: 4 * 60, body: "Hi Dana,\n\nSorry about that - thank you for the photo. I've asked the vendor to send a replacement bag and I'll confirm the delivery date here by tomorrow. You don't need to return the damaged one." },
                    { from: 'agent', internal: true, minutesAgo: 4 * 60 - 5, body: 'Escalated to vendor ops: second torn-bag report this month from the same vendor. Asked them to check packing on 25 kg bags. Replacement, not refund, per the customer.' },
                ],
            },
            {
                requester: ridgewayOwner, subject: 'Why are my payouts on hold?', category: 'VENDOR', impact: 'QUESTION', priority: 'P4',
                status: 'OPEN', openedMinutesAgo: 9 * 60,
                messages: [{ from: 'customer', minutesAgo: 9 * 60, body: 'My statement shows several orders as "Held". When will I be paid for them?' }],
            },
            {
                requester: shopper('Marcus Thompson'), subject: "Can't sign in", category: 'ACCOUNT', impact: 'BLOCKED', priority: 'P1',
                status: 'RESOLVED', openedMinutesAgo: 3 * 24 * 60,
                messages: [
                    { from: 'customer', minutesAgo: 3 * 24 * 60, body: 'It keeps saying too many attempts. I need to reorder feed today.' },
                    { from: 'agent', minutesAgo: 3 * 24 * 60 - 22, body: "Hi Marcus,\n\nAfter 5 attempts in a minute sign-ins pause briefly to protect your account. I checked and your account is fine - the email had a space at the end. Try again now, without the space." },
                    { from: 'customer', minutesAgo: 3 * 24 * 60 - 40, body: "That was it, I'm in. Thanks!" },
                ],
            },
            {
                requester: shopper('Henry Walsh'), subject: 'Can I change my delivery address after ordering?', category: 'ORDER', impact: 'QUESTION', priority: 'P4',
                status: 'CLOSED', openedMinutesAgo: 9 * 24 * 60,
                messages: [
                    { from: 'customer', minutesAgo: 9 * 24 * 60, body: 'I ordered to my work address by mistake.' },
                    { from: 'agent', minutesAgo: 9 * 24 * 60 - 180, body: "Hi Henry,\n\nOrders keep the address they were placed with, so the vendor ships exactly where you chose. While it's still awaiting payment you can cancel it from Account › Orders and order again to the right address." },
                ],
            },
            {
                requester: shopper('Lucia Romero'), subject: 'Refund for a cancelled order', category: 'REFUND', impact: 'DEGRADED', priority: 'P2',
                status: 'RESOLVED', openedMinutesAgo: 6 * 24 * 60,
                messages: [
                    { from: 'customer', minutesAgo: 6 * 24 * 60, body: 'I cancelled an order before it was paid. Will I be charged?' },
                    { from: 'agent', minutesAgo: 6 * 24 * 60 - 95, body: "Hi Lucia,\n\nNo - the order was cancelled before any payment went through, so nothing was charged and the items went back on sale." },
                ],
            },
        ];
        for (const t of tickets) {
            const opened = minutesAgo(t.openedMinutesAgo);
            const firstAgent = t.messages.find((m) => m.from === 'agent' && !m.internal);
            const ticket = await db.supportTicket.create({
                data: {
                    subject: t.subject, category: t.category, impact: t.impact, priority: t.priority, status: t.status,
                    requesterId: t.requester.id, orderId: t.orderId, requestId: t.requestId, escalatedTo: t.escalatedTo,
                    assigneeId: firstAgent ? agent.id : null,
                    firstResponseDueAt: due(opened, SLA[t.priority]),
                    firstRespondedAt: firstAgent ? minutesAgo(firstAgent.minutesAgo) : null,
                    resolvedAt: t.status === 'RESOLVED' || t.status === 'CLOSED' ? minutesAgo(t.messages[t.messages.length - 1].minutesAgo - 30) : null,
                    createdAt: opened,
                },
            });
            for (const m of t.messages) {
                await db.supportMessage.create({
                    data: { ticketId: ticket.id, authorId: m.from === 'agent' ? agent.id : t.requester.id, body: m.body, internal: m.internal ?? false, createdAt: minutesAgo(m.minutesAgo) },
                });
            }
        }

        // ------------------------------------------------------------ notifications
        const notes: { userId: string; type: NotificationType; title: string; body: string; data: Prisma.InputJsonValue; createdAt: Date; readAt?: Date }[] = [
            { userId: jordan.id, type: 'VENDOR_ORDER_STATUS', title: 'Your Ridgeway shipment is on its way', body: 'Ridgeway Feed & Livestock marked their part of your order as shipped.', data: { orderId: jordanOrder1.id }, createdAt: daysAgo(1) },
            { userId: jordan.id, type: 'VENDOR_ORDER_STATUS', title: 'Delivered: Meridian Animal Health', body: 'Your cold-chain shipment from Meridian was delivered.', data: { orderId: jordanOrder1.id }, createdAt: daysAgo(1, 9) },
            { userId: jordan.id, type: 'ORDER_PLACED', title: 'Order confirmed', body: 'Thanks for your order. Each vendor will ship its part separately.', data: { orderId: jordanOrder2.id }, createdAt: daysAgo(21), readAt: daysAgo(21) },
        ];
        await db.notification.createMany({ data: notes });

        const counts = {
            users: await db.user.count(), vendors: await db.vendor.count(), products: await db.product.count(),
            orders: await db.order.count(), reviews: await db.review.count(),
        };
        console.log('seeded demo marketplace', counts);
        console.log(`demo logins (password "${DEMO_PASSWORD}"): ${admin.email} · ${jordan.email} · ridgeway@nuvita.test · support@nuvita.test`);
    }, { timeout: 600_000, maxWait: 10_000 });
}

async function main() {
    await seedSpecies();

    const production = process.env.NODE_ENV === 'production';
    if (production && process.env.SEED_DEMO !== 'true') {
        console.log('NODE_ENV=production: demo data skipped (set SEED_DEMO=true to seed it anyway)');
        return;
    }
    await seedDemo();
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
