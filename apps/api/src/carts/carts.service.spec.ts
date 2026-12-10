import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CartsService } from './carts.service';
import { PrismaService } from '../prisma/prisma.service';
import { DeliveryZonesService } from '../delivery-zones/delivery-zones.service';
import { StorageService } from '../uploads/storage.service';

describe('CartsService', () => {
  let service: CartsService;
  let prisma: any;
  let zones: { resolve: jest.Mock };

  const PRODUCT = {
    id: 'p1', name: 'Cold Pressed Ginger Shot 250ml', price: 4999,
    stock: 10, isActive: true, vendorId: 'v1', variants: [],
  };
  const VARIANT = {
    id: 'var1', productId: 'p1', name: '25kg', price: 150000,
    stock: 20, isActive: true,
  };
  const CART = { id: 'cart1', userId: 'u1' };
  const ITEM = { id: 'item1', cartId: 'cart1', productId: 'p1', variantId: null, quantity: 2 };

  beforeEach(async () => {
    prisma = {
      product: { findUnique: jest.fn().mockResolvedValue(PRODUCT) },
      productVariant: { findUnique: jest.fn().mockResolvedValue(VARIANT) },
      address: { findFirst: jest.fn() },
      cart: {
        findUnique: jest.fn().mockResolvedValue(CART),
        upsert: jest.fn().mockResolvedValue(CART),
      },
      cartItem: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(ITEM),
        update: jest.fn().mockResolvedValue(ITEM),
        delete: jest.fn().mockResolvedValue(ITEM),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartsService,
        { provide: PrismaService, useValue: prisma },
        { provide: DeliveryZonesService, useValue: (zones = { resolve: jest.fn() }) },
        { provide: StorageService, useValue: { displayUrl: jest.fn(async (key: string) => `https://img/${key}`) } },
      ],
    }).compile();

    service = module.get<CartsService>(CartsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getCart', () => {
    it('loads the cart by userId with its items, products, vendors and variants', async () => {
      prisma.cart.findUnique.mockResolvedValue({ ...CART, items: [] });
      await service.getCart('u1');

      const args = prisma.cart.findUnique.mock.calls[0][0];
      expect(args.where).toEqual({ userId: 'u1' });
      expect(args.include.items.include.variant).toBe(true);
      expect(args.include.items.include.product.include.vendor).toBeDefined();
    });

    it('returns an empty cart shape without creating a row', async () => {
      prisma.cart.findUnique.mockResolvedValue(null);

      await expect(service.getCart('u1')).resolves.toEqual({ userId: 'u1', items: [] });
      expect(prisma.cart.upsert).not.toHaveBeenCalled();
    });
  });

  describe('addItem', () => {
    it('404s when the product does not exist', async () => {
      prisma.product.findUnique.mockResolvedValue(null);

      await expect(service.addItem('u1', { productId: 'ghost', quantity: 1 }))
        .rejects.toThrow(NotFoundException);
    });

    it('rejects a deactivated product', async () => {
      prisma.product.findUnique.mockResolvedValue({ ...PRODUCT, isActive: false });

      await expect(service.addItem('u1', { productId: 'p1', quantity: 1 }))
        .rejects.toThrow(BadRequestException);
    });

    it('upserts the cart by userId so a first add cannot race itself', async () => {
      await service.addItem('u1', { productId: 'p1', quantity: 1 });

      expect(prisma.cart.upsert).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        update: {},
        create: { userId: 'u1' },
      });
    });

    it('increments an existing line instead of duplicating it', async () => {
      prisma.cartItem.findFirst.mockResolvedValue(ITEM);

      await service.addItem('u1', { productId: 'p1', quantity: 3 });

      expect(prisma.cartItem.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'item1' },
          data: { quantity: { increment: 3 } },
        }),
      );
      expect(prisma.cartItem.create).not.toHaveBeenCalled();
    });

    // the (cart, product, variant) key cannot be a Prisma compound unique because
    // variantId is nullable, so the lookup has to spell out the null explicitly
    it('looks an existing line up by an explicit null variantId', async () => {
      await service.addItem('u1', { productId: 'p1', quantity: 1 });

      expect(prisma.cartItem.findFirst).toHaveBeenCalledWith({
        where: { cartId: 'cart1', productId: 'p1', variantId: null },
      });
    });

    describe('variants', () => {
      const withVariants = { ...PRODUCT, variants: [{ id: 'var1' }, { id: 'var2' }] };

      it('refuses a product sold by variant when no variant is chosen', async () => {
        prisma.product.findUnique.mockResolvedValue(withVariants);

        await expect(service.addItem('u1', { productId: 'p1', quantity: 1 }))
          .rejects.toThrow(/sold by variant/i);
      });

      it('404s for a variant that does not exist', async () => {
        prisma.product.findUnique.mockResolvedValue(withVariants);
        prisma.productVariant.findUnique.mockResolvedValue(null);

        await expect(service.addItem('u1', { productId: 'p1', variantId: 'ghost', quantity: 1 }))
          .rejects.toThrow(NotFoundException);
      });

      // pairing a cheap variant id with a different product would otherwise
      // let a buyer pay the wrong price
      it('refuses a variant belonging to another product', async () => {
        prisma.product.findUnique.mockResolvedValue(withVariants);
        prisma.productVariant.findUnique.mockResolvedValue({ ...VARIANT, productId: 'other' });

        await expect(service.addItem('u1', { productId: 'p1', variantId: 'var1', quantity: 1 }))
          .rejects.toThrow(/does not belong/i);
      });

      it('rejects a deactivated variant', async () => {
        prisma.product.findUnique.mockResolvedValue(withVariants);
        prisma.productVariant.findUnique.mockResolvedValue({ ...VARIANT, isActive: false });

        await expect(service.addItem('u1', { productId: 'p1', variantId: 'var1', quantity: 1 }))
          .rejects.toThrow(BadRequestException);
      });

      it('stores the variant on the new line', async () => {
        prisma.product.findUnique.mockResolvedValue(withVariants);

        await service.addItem('u1', { productId: 'p1', variantId: 'var1', quantity: 2 });

        expect(prisma.cartItem.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: { cartId: 'cart1', productId: 'p1', variantId: 'var1', quantity: 2 },
          }),
        );
      });

      it('keeps two variants of one product as separate lines', async () => {
        prisma.product.findUnique.mockResolvedValue(withVariants);
        prisma.cartItem.findFirst.mockResolvedValue(null);

        await service.addItem('u1', { productId: 'p1', variantId: 'var1', quantity: 1 });

        expect(prisma.cartItem.findFirst).toHaveBeenCalledWith({
          where: { cartId: 'cart1', productId: 'p1', variantId: 'var1' },
        });
        expect(prisma.cartItem.create).toHaveBeenCalled();
      });
    });
  });

  // lines are addressed by their own id: with variants, productId no longer
  // identifies one line, since a cart can hold 5kg and 25kg of the same product
  describe('updateItem', () => {
    it('404s when the user has no cart', async () => {
      prisma.cart.findUnique.mockResolvedValue(null);

      await expect(service.updateItem('u1', 'item1', { quantity: 5 }))
        .rejects.toThrow(NotFoundException);
    });

    it('404s when that item is not in the cart', async () => {
      prisma.cartItem.findFirst.mockResolvedValue(null);

      await expect(service.updateItem('u1', 'item1', { quantity: 5 }))
        .rejects.toThrow(NotFoundException);
    });

    // scoped by cartId in the same query: a bare findUnique on the item id
    // would let one user edit another user's cart line
    it('scopes the lookup to the caller own cart', async () => {
      prisma.cartItem.findFirst.mockResolvedValue(ITEM);

      await service.updateItem('u1', 'item1', { quantity: 5 });

      expect(prisma.cartItem.findFirst).toHaveBeenCalledWith({
        where: { id: 'item1', cartId: 'cart1' },
      });
    });

    it('sets the exact quantity rather than incrementing', async () => {
      prisma.cartItem.findFirst.mockResolvedValue(ITEM);

      await service.updateItem('u1', 'item1', { quantity: 5 });

      expect(prisma.cartItem.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'item1' },
          data: { quantity: 5 },
        }),
      );
    });
  });

  describe('removeItem', () => {
    it('404s when the user has no cart', async () => {
      prisma.cart.findUnique.mockResolvedValue(null);

      await expect(service.removeItem('u1', 'item1')).rejects.toThrow(NotFoundException);
    });

    it('404s when that item is not in the cart', async () => {
      prisma.cartItem.findFirst.mockResolvedValue(null);

      await expect(service.removeItem('u1', 'item1')).rejects.toThrow(NotFoundException);
    });

    it('deletes the line by its own id', async () => {
      prisma.cartItem.findFirst.mockResolvedValue(ITEM);

      await service.removeItem('u1', 'item1');

      expect(prisma.cartItem.delete).toHaveBeenCalledWith({ where: { id: 'item1' } });
    });
  });

  describe('clearCart', () => {
    it('finds the cart by userId and deletes every item in it', async () => {
      await service.clearCart('u1');

      expect(prisma.cart.findUnique).toHaveBeenCalledWith({ where: { userId: 'u1' } });
      expect(prisma.cartItem.deleteMany).toHaveBeenCalledWith({ where: { cartId: 'cart1' } });
    });

    it('is a no-op when the user has no cart', async () => {
      prisma.cart.findUnique.mockResolvedValue(null);

      await expect(service.clearCart('u1')).resolves.toBeUndefined();
      expect(prisma.cartItem.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('quote', () => {
    const line = (id: string, vendorId: string, price: number, quantity: number, stock = 10) => ({
      id, quantity, variant: null,
      product: { id: `p-${id}`, vendorId, price, stock, isActive: true, images: [], vendor: { id: vendorId, name: vendorId } },
    });
    const ADDRESS = { id: 'a1', country: 'US', state: 'CA', city: 'Oakland' };

    beforeEach(() => {
      prisma.cart.findUnique.mockResolvedValue({
        ...CART,
        items: [line('i1', 'greenhollow', 1000, 2), line('i2', 'ridgeway', 2350, 1)],
      });
      prisma.address.findFirst.mockResolvedValue(ADDRESS);
    });

    it('groups lines per vendor and prices each against the address', async () => {
      zones.resolve.mockImplementation(async (vendorId: string) => ({ zoneId: 'z', zoneName: 'Bay', fee: vendorId === 'greenhollow' ? 499 : 1400 }));

      const quote = await service.quote('u1');

      expect(quote.groups.map((g: any) => [g.vendor.id, g.subtotal, g.delivery.fee])).toEqual([
        ['greenhollow', 2000, 499],
        ['ridgeway', 2350, 1400],
      ]);
      expect(quote.total).toBe(2000 + 499 + 2350 + 1400);
      expect(quote.canCheckout).toBe(true);
    });

    it('reports a vendor that does not deliver there, and leaves it out of the total', async () => {
      zones.resolve.mockImplementation(async (vendorId: string) => (vendorId === 'ridgeway' ? null : { zoneId: 'z', zoneName: 'Bay', fee: 0 }));

      const quote = await service.quote('u1');

      expect(quote.groups.find((g: any) => g.vendor.id === 'ridgeway')!.deliverable).toBe(false);
      expect(quote.total).toBe(2000);
      expect(quote.canCheckout).toBe(false);
    });

    it('flags a line with less stock than requested', async () => {
      prisma.cart.findUnique.mockResolvedValue({ ...CART, items: [line('i1', 'greenhollow', 1000, 5, 2)] });
      zones.resolve.mockResolvedValue({ zoneId: 'z', zoneName: 'Bay', fee: 0 });

      const quote = await service.quote('u1');

      expect(quote.groups[0].problems).toEqual([{ itemId: 'i1', reason: 'stock', available: 2 }]);
      expect(quote.canCheckout).toBe(false);
    });

    it('404s for an address that is not the caller\'s', async () => {
      prisma.address.findFirst.mockResolvedValue(null);
      await expect(service.quote('u1', 'someone-elses')).rejects.toThrow(NotFoundException);
    });

    it('cannot check out without any address', async () => {
      prisma.address.findFirst.mockResolvedValue(null);

      const quote = await service.quote('u1');

      expect(quote.groups.every((g: any) => g.deliverable === null)).toBe(true);
      expect(quote.canCheckout).toBe(false);
    });
  });
});
