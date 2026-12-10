import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { io, Socket } from 'socket.io-client';
import { AddressInfo } from 'node:net';
import { ThrottlerStorage } from '@nestjs/throttler';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuthService } from '../src/auth/auth.service';
import { StorageService } from '../src/uploads/storage.service';
import { configureApp } from '../src/app.setup';
import { resetThrottler } from './reset-throttler';
import { CacheService } from '../src/cache/cache.service';
import { CacheNamespace } from '../src/cache/cache-keys';

// End-to-end coverage for the infrastructure the roadmap listed as untested -
// the catalogue cache, realtime notifications and image uploads - plus the
// features added with the web client: markets, the checkout quote, payouts and
// the refresh-token grace window.
//
// Storage is the one fake: a real bucket is not part of the test stack, so the
// S3 calls are replaced with an in-memory object store that behaves like one.
describe('Infrastructure (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let auth: AuthService;
    let throttlerStorage: unknown;
    let baseUrl: string;
    let seq = 0;
    const bucket = new Map<string, { bytes: number; mimeType: string }>();

    const fakeStorage = {
        isConfigured: () => true,
        presignUpload: async (prefix: string, mimeType: string, bytes: number) => {
            const key = `${prefix}/${++seq}.webp`;
            return { uploadUrl: `https://bucket.test/${key}`, key, expiresIn: 300, maxBytes: 5242880, requiredHeaders: { 'Content-Type': mimeType, 'Content-Length': String(bytes) } };
        },
        // the browser's PUT, simulated by the test before confirming
        statObject: async (key: string) => {
            const object = bucket.get(key);
            if (!object) throw new BadRequestException(`No uploaded object found for key "${key}". Upload to the presigned URL first.`);
            return object;
        },
        delete: async (key: string) => { bucket.delete(key); },
        urlFor: async (key: string) => (key.startsWith('http') ? key : `https://cdn.test/${key}`),
        displayUrl: async (key: string) => (key.startsWith('http') ? key : `https://cdn.test/${key}`),
        listObjects: async () => [],
        buildKey: () => 'unused',
    };

    const http = () => request(app.getHttpServer());

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
            .overrideProvider(StorageService).useValue(fakeStorage)
            .compile();
        app = moduleFixture.createNestApplication();
        configureApp(app);
        await app.init();
        // a real port, so a real Socket.IO client can connect
        await app.listen(0);
        baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
        prisma = app.get(PrismaService);
        auth = app.get(AuthService);
        throttlerStorage = app.get(ThrottlerStorage);
    });

    afterAll(async () => {
        await app.close();
    });

    beforeEach(async () => {
        const tables = await prisma.$queryRaw<{ tablename: string }[]>`
            SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
        `;
        const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
        if (list) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
        resetThrottler(throttlerStorage);
        bucket.clear();
        // Redis survives TRUNCATE: bump every namespace so one test's cached
        // pages (or a previous run's) never answer the next test
        const cache = app.get(CacheService);
        for (const namespace of Object.values(CacheNamespace)) await cache.invalidate(namespace);
    });

    const user = async (over: Record<string, unknown> = {}) => {
        seq += 1;
        const created = await prisma.user.create({ data: { email: `infra-${seq}@test.com`, passwordHash: 'x', name: `Infra Person ${seq}`, ...over } });
        const tokens = await auth.login({ id: created.id, email: created.email, isAdmin: created.isAdmin, isVendor: created.isVendor });
        return { user: created, token: tokens.access_token, refresh: tokens.refresh_token };
    };

    // an approved vendor delivering to Oakland, with one product
    const shop = async () => {
        const owner = await user({ isVendor: true });
        const vendor = await prisma.vendor.create({ data: { name: `Vendor ${seq}`, slug: `vendor-${seq}`, ownerId: owner.user.id, isApproved: true } });
        await prisma.deliveryZone.create({ data: { vendorId: vendor.id, name: 'Oakland', country: 'US', state: 'CA', city: 'Oakland', fee: 500, freeAbove: 10000 } });
        const product = await prisma.product.create({ data: { name: `Feed ${seq}`, slug: `feed-${seq}`, price: 2500, stock: 20, segments: ['LIVESTOCK'], vendorId: vendor.id } });
        return { owner, vendor, product };
    };

    const buyerWithCart = async (productId: string, quantity = 2) => {
        const buyer = await user();
        const address = await prisma.address.create({ data: { userId: buyer.user.id, line1: '1 Lakeshore Ave', city: 'Oakland', state: 'CA', country: 'US', isDefault: true } });
        await http().post('/api/v1/cart/items').set('Authorization', `Bearer ${buyer.token}`).send({ productId, quantity }).expect(201);
        return { buyer, address };
    };

    const eventually = async <T>(read: () => Promise<T>, ok: (value: T) => boolean, timeoutMs = 4000) => {
        const started = Date.now();
        for (;;) {
            const value = await read();
            if (ok(value)) return value;
            if (Date.now() - started > timeoutMs) return value;
            await new Promise((r) => setTimeout(r, 100));
        }
    };

    describe('catalogue cache', () => {
        it('serves a cached listing and drops it when a product is created', async () => {
            const { owner, vendor } = await shop();
            const first = await http().get('/api/v1/products').expect(200);
            expect(first.body.meta.total).toBe(1);

            await http().post('/api/v1/products').set('Authorization', `Bearer ${owner.token}`)
                .send({ name: 'Mineral Lick', price: 3100, vendorId: vendor.id, segments: ['LIVESTOCK'] }).expect(201);

            const second = await http().get('/api/v1/products').expect(200);
            expect(second.body.meta.total).toBe(2);
        });

        it('rebuilds the navigation when an admin adds a category to a market', async () => {
            const admin = await user({ isAdmin: true });
            const market = await prisma.market.create({ data: { slug: 'farm', name: 'Farm' } });
            const before = await http().get('/api/v1/markets').expect(200);
            expect(before.body[0].categories).toHaveLength(0);

            await http().post('/api/v1/categories').set('Authorization', `Bearer ${admin.token}`).send({ name: 'Poultry', marketId: market.id }).expect(201);

            const after = await http().get('/api/v1/markets').expect(200);
            expect(after.body[0].categories.map((c: { name: string }) => c.name)).toEqual(['Poultry']);
        });
    });

    describe('storefront filters', () => {
        it('narrows by facet attributes and reports facet counts', async () => {
            const { vendor } = await shop();
            await prisma.product.create({ data: { name: 'Organic Oats', slug: 'organic-oats', price: 900, stock: 5, segments: ['HUMAN'], vendorId: vendor.id, attributes: { diet: ['Organic', 'Vegan'] }, brand: 'Hollow' } });

            const organic = await http().get('/api/v1/products?attrs=diet:Organic').expect(200);
            expect(organic.body.data.map((p: { name: string }) => p.name)).toEqual(['Organic Oats']);

            const facets = await http().get('/api/v1/products/facets').expect(200);
            expect(facets.body.attributes.diet).toEqual(expect.arrayContaining([{ value: 'Organic', count: 1 }]));
            expect(facets.body.brands).toEqual([{ value: 'Hollow', count: 1 }]);
        });
    });

    describe('checkout quote', () => {
        it('prices each vendor for the address and flags one that does not deliver', async () => {
            const near = await shop();
            const far = await shop();
            await prisma.deliveryZone.deleteMany({ where: { vendorId: far.vendor.id } });
            const { buyer } = await buyerWithCart(near.product.id);
            await http().post('/api/v1/cart/items').set('Authorization', `Bearer ${buyer.token}`).send({ productId: far.product.id, quantity: 1 }).expect(201);

            const quote = await http().get('/api/v1/cart/quote').set('Authorization', `Bearer ${buyer.token}`).expect(200);

            const byVendor = Object.fromEntries(quote.body.groups.map((g: { vendor: { id: string }; deliverable: boolean }) => [g.vendor.id, g.deliverable]));
            expect(byVendor[near.vendor.id]).toBe(true);
            expect(byVendor[far.vendor.id]).toBe(false);
            expect(quote.body.canCheckout).toBe(false);
        });
    });

    describe('realtime notifications', () => {
        let socket: Socket | undefined;
        afterEach(() => socket?.disconnect());

        it('pushes a status change to the buyer over the socket and keeps it in the inbox', async () => {
            const { owner, product } = await shop();
            const { buyer, address } = await buyerWithCart(product.id);
            const order = await http().post('/api/v1/orders').set('Authorization', `Bearer ${buyer.token}`).send({ shippingAddressId: address.id }).expect(201);

            socket = io(`${baseUrl}/notifications`, { auth: { token: buyer.token }, transports: ['websocket'] });
            await new Promise<void>((resolve, reject) => {
                socket!.on('ready', () => resolve());
                socket!.on('unauthorized', () => reject(new Error('socket refused the token')));
                setTimeout(() => reject(new Error('socket never became ready')), 4000);
            });
            const pushed = new Promise<{ title: string }>((resolve) => socket!.on('notification', resolve));

            await http().patch(`/api/v1/orders/vendor-orders/${order.body.vendorOrders[0].id}/status`)
                .set('Authorization', `Bearer ${owner.token}`).send({ status: 'ACCEPTED' }).expect(200);

            const notification = await Promise.race([pushed, new Promise<null>((r) => setTimeout(() => r(null), 4000))]);
            expect(notification?.title).toBeDefined();

            const unread = await http().get('/api/v1/notifications/unread-count').set('Authorization', `Bearer ${buyer.token}`).expect(200);
            expect(unread.body.unread).toBeGreaterThanOrEqual(1);
        });

        it('refuses a socket without a valid token', async () => {
            socket = io(`${baseUrl}/notifications`, { auth: { token: 'forged' }, transports: ['websocket'] });
            const refused = await new Promise<boolean>((resolve) => {
                socket!.on('unauthorized', () => resolve(true));
                socket!.on('ready', () => resolve(false));
                setTimeout(() => resolve(false), 4000);
            });
            expect(refused).toBe(true);
        });
    });

    describe('image uploads', () => {
        it('presigns, refuses an upload that never happened, then records the real one', async () => {
            const { owner, product } = await shop();
            const auth = { Authorization: `Bearer ${owner.token}` };

            const signed = await http().post(`/api/v1/products/${product.id}/images/presign`).set(auth).send({ mimeType: 'image/webp', bytes: 2048 }).expect(201);
            expect(signed.body.key).toMatch(new RegExp(`^products/${product.id}/`));

            // confirming before the PUT: there is no object yet
            await http().post(`/api/v1/products/${product.id}/images`).set(auth).send({ key: signed.body.key }).expect(400);

            bucket.set(signed.body.key, { bytes: 2048, mimeType: 'image/webp' });
            await http().post(`/api/v1/products/${product.id}/images`).set(auth).send({ key: signed.body.key, alt: 'bag' }).expect(201);

            const images = await http().get(`/api/v1/products/${product.id}/images`).expect(200);
            expect(images.body[0].url).toBe(`https://cdn.test/${signed.body.key}`);
        });

        it("refuses to attach another product's key", async () => {
            const { owner, product } = await shop();
            await http().post(`/api/v1/products/${product.id}/images`).set('Authorization', `Bearer ${owner.token}`)
                .send({ key: 'products/someone-else/1.webp' }).expect(400);
        });

        it('uploads a vendor logo and exposes its url on the storefront', async () => {
            const { owner, vendor } = await shop();
            const auth = { Authorization: `Bearer ${owner.token}` };
            const signed = await http().post(`/api/v1/vendors/${vendor.id}/logo/presign`).set(auth).send({ mimeType: 'image/png', bytes: 900 }).expect(201);
            bucket.set(signed.body.key, { bytes: 900, mimeType: 'image/png' });
            await http().put(`/api/v1/vendors/${vendor.id}/logo`).set(auth).send({ key: signed.body.key }).expect(200);

            const storefront = await http().get(`/api/v1/vendors/by-slug/${vendor.slug}`).expect(200);
            expect(storefront.body.logoUrl).toBe(`https://cdn.test/${signed.body.key}`);
            expect(storefront.body).not.toHaveProperty('stripeAccountId');
        });
    });

    describe('payouts', () => {
        it('settles a vendor order when it is delivered and lists it on the statement', async () => {
            const { owner, vendor, product } = await shop();
            const { buyer, address } = await buyerWithCart(product.id, 2);
            const order = await http().post('/api/v1/orders').set('Authorization', `Bearer ${buyer.token}`).send({ shippingAddressId: address.id }).expect(201);
            const vendorOrderId = order.body.vendorOrders[0].id;
            for (const status of ['ACCEPTED', 'SHIPPED', 'DELIVERED']) {
                await http().patch(`/api/v1/orders/vendor-orders/${vendorOrderId}/status`).set('Authorization', `Bearer ${owner.token}`).send({ status }).expect(200);
            }

            // settlement runs in the event listener, after the request has returned
            const settled = await eventually(() => prisma.vendorOrder.findUniqueOrThrow({ where: { id: vendorOrderId } }), (v) => v.payoutStatus !== 'NOT_DUE');
            expect(settled.payoutStatus).toBe('PENDING');
            expect(settled.commissionAmount).toBe(Math.round(5000 * 0.12));
            expect(settled.payoutAmount).toBe(5000 - 600 + 500);

            const statement = await http().get(`/api/v1/vendors/${vendor.id}/statements`).set('Authorization', `Bearer ${owner.token}`).expect(200);
            expect(statement.body.totals.pending).toBe(4900);
        });
    });

    describe('refresh token grace window', () => {
        it('serves two near-simultaneous refreshes with the same token instead of revoking every session', async () => {
            const { refresh } = await user();
            const [a, b] = await Promise.all([
                http().post('/api/v1/auth/refresh').send({ refresh_token: refresh }),
                http().post('/api/v1/auth/refresh').send({ refresh_token: refresh }),
            ]);
            expect([a.status, b.status]).toEqual([201, 201]);
        });
    });
});
