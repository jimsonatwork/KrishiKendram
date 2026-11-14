import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { MarketplaceService } from './marketplace.service';
import { mkdirSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHmac } from 'node:crypto';

describe('MarketplaceService', () => {
  const prisma: any = {
    resourceRelationship: { findFirst: jest.fn() },
    farmAsset: { findFirst: jest.fn(), findUnique: jest.fn() },
    crop: { findFirst: jest.fn(), findUnique: jest.fn() },
    farm: { findFirst: jest.fn() },
    livestock: { findFirst: jest.fn(), findUnique: jest.fn() },
    inventoryItem: { findFirst: jest.fn(), updateMany: jest.fn() },
    inventoryTransaction: { create: jest.fn() },
    marketplaceListing: { findFirst: jest.fn(), findMany: jest.fn() },
    marketplaceListingViewEvent: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn() },
    marketplaceListingQuestion: { findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), updateMany: jest.fn(), count: jest.fn().mockResolvedValue(0) },
    marketplaceOrder: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    marketplacePayment: { create: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    marketplacePaymentEvent: { findUnique: jest.fn(), create: jest.fn() },
    marketplaceChargeback: { findUnique: jest.fn(), findFirst: jest.fn() },
    marketplaceLedgerEntry: { create: jest.fn() },
    marketplaceReview: { findUnique: jest.fn(), findMany: jest.fn() },
    marketplaceRestriction: { findFirst: jest.fn().mockResolvedValue(null), findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    marketplaceTrustCase: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    marketplaceCommercePolicy: { findUnique: jest.fn(), upsert: jest.fn() },
    marketplaceFeatureFlag: { findUnique: jest.fn().mockResolvedValue(null), findMany: jest.fn(), createMany: jest.fn().mockResolvedValue({ count: 0 }), upsert: jest.fn() },
    $transaction: jest.fn(),
  };
  const authorization: any = { assertCan: jest.fn() };
  const audit: any = { createInTransaction: jest.fn() };
  const registry: any = {
    validateResourceField: jest.fn(),
    validateResourceObject: jest.fn(),
    validateField: jest.fn(),
    getField: jest.fn(),
  };
  const inventory: any = {
    getMarketplaceListingSource: jest.fn().mockResolvedValue({ id: 'inventory-1', ownerId: 'owner-1', quantityOnHand: 5, name: 'Paddy seed', unit: 'kg' }),
    decrementForMarketplaceSale: jest.fn().mockResolvedValue({ itemId: 'inventory-1', quantityBefore: 8, quantityAfter: 5 }),
  };
  let service: MarketplaceService;
  let txLedgerEntryCreate: jest.Mock;
  let txBookingRequestCreate: jest.Mock;
  let txBookingRequestFindUnique: jest.Mock;
  let txBookingRequestFindFirst: jest.Mock;
  let txBookingRequestUpdate: jest.Mock;
  let txQueryRawUnsafe: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.marketplaceCommercePolicy.findUnique.mockResolvedValue(null);
    prisma.marketplaceFeatureFlag.findUnique.mockResolvedValue(null);
    service = new MarketplaceService(prisma, authorization, audit, registry, inventory);
    txLedgerEntryCreate = jest.fn().mockResolvedValue({ id: 'ledger-entry-1' });
    txBookingRequestCreate = jest.fn().mockImplementation(({ data }: any) => ({ id: 'booking-1', ...data }));
    txBookingRequestFindUnique = jest.fn().mockResolvedValue(null);
    txBookingRequestFindFirst = jest.fn().mockResolvedValue(null);
    txBookingRequestUpdate = jest.fn().mockImplementation(({ where, data }: any) => ({ id: where.id, ...data }));
    txQueryRawUnsafe = jest.fn().mockResolvedValue([]);
    prisma.$transaction.mockImplementation((cb: any) => cb({
      marketplaceListing: { create: jest.fn().mockResolvedValue({ id: 'listing-1', status: 'DRAFT' }), update: jest.fn().mockResolvedValue({ id: 'listing-1' }), findUnique: jest.fn().mockResolvedValue(null), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      marketplaceOrder: { create: jest.fn().mockResolvedValue({ id: 'order-1', status: 'PENDING' }), findUnique: jest.fn().mockResolvedValue({ id: 'order-1', status: 'ACCEPTED' }), updateMany: jest.fn().mockResolvedValue({ count: 1 }), update: jest.fn().mockResolvedValue({ id: 'order-1', status: 'ACCEPTED' }) },
      marketplaceBookingRequest: { create: txBookingRequestCreate, findUnique: txBookingRequestFindUnique, findFirst: txBookingRequestFindFirst, update: txBookingRequestUpdate },
      marketplaceListingQuestion: { create: jest.fn().mockImplementation(({ data }: any) => ({ id: 'question-1', ...data, createdAt: new Date() })), findUnique: jest.fn().mockResolvedValue({ id: 'question-1', status: 'ANSWERED', answeredAt: new Date() }), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      $queryRawUnsafe: txQueryRawUnsafe,
      marketplacePayment: {
        create: jest.fn().mockImplementation(({ data }: any) => ({ id: 'payment-1', ...data, createdAt: new Date() })),
        update: jest.fn().mockImplementation(({ where, data }: any) => ({ id: where.id, orderId: 'order-1', provider: 'sandbox', amount: '123.45', currency: 'INR', ...data })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue({ id: 'payment-1', status: 'CAPTURED' }),
      },
      marketplacePaymentEvent: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'payment-event-1' }) },
      marketplaceLedgerEntry: { create: txLedgerEntryCreate },
    marketplaceReview: { create: jest.fn().mockResolvedValue({ id: 'review-1', status: 'PENDING' }), findMany: jest.fn(), findUnique: jest.fn().mockResolvedValue({ id: 'review-1', status: 'PUBLISHED' }), updateMany: jest.fn().mockResolvedValue({ count: 1 }), update: jest.fn().mockResolvedValue({ id: 'review-1', status: 'PUBLISHED' }) },
      marketplaceTrustCase: { create: jest.fn().mockResolvedValue({ id: 'case-1', status: 'OPEN', category: 'NON_DELIVERY', orderId: 'order-1', listingId: null }), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn().mockResolvedValue({ id: 'case-1', status: 'RESOLVED' }) },
      marketplaceFeatureFlag: { upsert: jest.fn().mockImplementation(({ where, create, update }: any) => ({ ...create, ...update, key: where.key })) },
      marketplaceRestriction: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'restriction-1' }), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      marketplaceCommercePolicy: { upsert: jest.fn() },
      notification: { create: jest.fn().mockResolvedValue({ id: 'notification-1' }), createMany: jest.fn().mockResolvedValue({ count: 1 }), findFirst: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
    }));
    registry.validateResourceField.mockImplementation((_r: string, _f: string, value: any) => ({ valid: true, value }));
    registry.validateResourceObject.mockImplementation(
      (
        resourceName: string,
        input: Record<string, unknown>,
        _options: { partial?: boolean } = {},
      ) => {
        const value: Record<string, unknown> = {};
        const errors: Record<string, string[]> = {};
        for (const [field, fieldValue] of Object.entries(input)) {
          if (fieldValue === undefined) continue;
          const result = registry.validateResourceField(
            resourceName,
            field,
            fieldValue,
          );
          if (!result.valid) errors[field] = result.errors ?? ['Invalid field.'];
          else value[field] = result.value;
        }
        return { valid: Object.keys(errors).length === 0, value, errors };
      },
    );
    registry.validateField.mockImplementation((_f: string, value: any) => ({ valid: true, value }));
    prisma.marketplaceOrder.create.mockResolvedValue({ id: 'order-1', status: 'PENDING' });
    prisma.marketplaceOrder.update.mockResolvedValue({ id: 'order-1', status: 'ACCEPTED' });
    prisma.marketplacePayment.findUnique.mockResolvedValue(null);
    prisma.marketplacePayment.findFirst.mockResolvedValue(null);
  });
  it('limits public last-hour visitor counts to currently published listings', async () => {
    prisma.marketplaceListingViewEvent.findMany.mockResolvedValue([{ sessionHash: 'session-a' }, { sessionHash: 'session-b' }]);

    const result = await service.getListingViewCount('listing-1');

    expect(prisma.marketplaceListingViewEvent.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        listingId: 'listing-1',
        listing: { status: 'PUBLISHED', deletedAt: null },
      }),
      distinct: ['sessionHash'],
    }));
    expect(result).toMatchObject({ listingId: 'listing-1', visitorsLastHour: 2, windowMinutes: 60 });
  });

  it('creates a listing only after resource ownership authorization', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'owner-1' });
    prisma.farmAsset.findFirst.mockResolvedValue({ id: 'asset-1', farm: { deletedAt: null } });
    const result = await service.create('owner-1', UserRole.FARMER, {
      resourceType: 'farmAsset', resourceId: 'asset-1', title: ' Seed ',
      quantity: 10, unit: 'kg', price: 50, currency: 'inr',
    });
    expect(result).toEqual({ id: 'listing-1', status: 'DRAFT' });
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({
      action: 'CREATE', ownerId: 'owner-1', resource: 'marketplaceListing',
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CREATE' }));
  });

  it('links an inventory-backed listing to farm-owned stock and rejects over-listing', async () => {
    inventory.getMarketplaceListingSource.mockResolvedValue({ id: 'inventory-1', ownerId: 'owner-1', quantityOnHand: 5, name: 'Paddy seed', unit: 'kg' });
    const result = await service.create('owner-1', UserRole.FARMER, {
      resourceType: 'inventoryItem', resourceId: 'inventory-1', title: 'Paddy seed',
      quantity: 4, unit: 'kg', price: 30, currency: 'INR',
    });
    expect(result).toEqual({ id: 'listing-1', status: 'DRAFT' });
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({ ownerId: 'owner-1', resource: 'marketplaceListing', action: 'CREATE' }));

    jest.clearAllMocks();
    inventory.getMarketplaceListingSource.mockResolvedValue({ id: 'inventory-1', ownerId: 'owner-1', quantityOnHand: 5, name: 'Paddy seed', unit: 'kg' });
    await expect(service.create('owner-1', UserRole.FARMER, {
      resourceType: 'inventoryItem', resourceId: 'inventory-1', title: 'Too much seed',
      quantity: 6, unit: 'kg', price: 30, currency: 'INR',
    })).rejects.toThrow('Listing quantity cannot exceed available inventory stock.');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('publishes Registry-backed field contracts for all supported Marketplace offering types', () => {
    const definitions = service.getOfferingTypes();
    expect(definitions.map((definition) => definition.type)).toEqual([
      'PRODUCT', 'DIGITAL', 'SERVICE', 'RENTAL', 'BOOKING', 'SUBSCRIPTION',
      'RFQ', 'PUBLIC_SERVICE', 'KNOWLEDGE', 'DONATION', 'JOB', 'LOGISTICS',
    ]);
    expect(definitions.find((definition) => definition.type === 'SERVICE')?.fields.map((field) => field.key)).toContain('serviceMode');
    expect(definitions.find((definition) => definition.type === 'DONATION')?.fields.some((field) => field.required)).toBe(true);
  });

  it('requires type-specific fields and rejects unknown offering detail keys before persistence', async () => {
    await expect(service.create('seller-1', UserRole.FARMER, {
      offeringType: 'SERVICE', category: 'SERVICES', title: 'Tractor repair',
    } as any)).rejects.toThrow('Service delivery mode is required');
    await expect(service.create('seller-1', UserRole.FARMER, {
      offeringType: 'PRODUCT', category: 'PRODUCE', title: 'Seed', offeringDetails: { unregisteredField: 'bad' },
    } as any)).rejects.toThrow('Unsupported Physical product detail field');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('persists canonical source references and validated offering details on linked listings', async () => {
    const listingCreate = jest.fn().mockResolvedValue({ id: 'listing-linked-1', status: 'DRAFT' });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({ marketplaceListing: { create: listingCreate } }));
    inventory.getMarketplaceListingSource.mockResolvedValue({ id: 'inventory-1', ownerId: 'owner-1', quantityOnHand: 5, name: 'Paddy seed', unit: 'kg' });
    await service.create('owner-1', UserRole.FARMER, {
      resourceType: 'inventoryItem', resourceId: 'inventory-1', sourceModule: 'inventory', sourceEntityId: 'inventory-1',
      offeringType: 'PRODUCT', offeringDetails: { condition: 'NEW', brand: 'KK Seed Co' },
      category: 'PRODUCE', title: 'Paddy seed', quantity: 4, unit: 'kg', price: 30, currency: 'INR',
    } as any);
    expect(listingCreate).toHaveBeenCalledWith({ data: expect.objectContaining({
      sourceModule: 'inventory', sourceEntityId: 'inventory-1', offeringType: 'PRODUCT',
      offeringDetails: { condition: 'NEW', brand: 'KK Seed Co' },
    }) });
  });

  it('creates a generic user-owned listing without a linked farm resource', async () => {
    const result = await service.create('seller-1', UserRole.FARMER, {
      category: 'PRODUCE', title: 'Fresh tomatoes', imageUrls: ['https://example.test/tomato.jpg'], videoUrls: ['https://youtube.com/watch?v=demo'], externalLinks: ['https://drive.google.com/file/d/demo/view'],
    } as any);
    expect(result).toEqual({ id: 'listing-1', status: 'DRAFT' });
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({ ownerId: 'seller-1', action: 'CREATE' }));
    expect(registry.validateField).toHaveBeenCalledWith('marketplaceListingImageUrl', 'https://example.test/tomato.jpg');
    expect(registry.validateField).toHaveBeenCalledWith('marketplaceListingVideoUrl', 'https://youtube.com/watch?v=demo');
    expect(registry.validateField).toHaveBeenCalledWith('marketplaceListingExternalLink', 'https://drive.google.com/file/d/demo/view');
  });

  it('validates all supplied listing fields through Registry', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'owner-1' });
    prisma.crop.findFirst.mockResolvedValue({ id: 'crop-1', farm: { deletedAt: null } });
    await service.create('owner-1', UserRole.FARMER, {
      resourceType: 'crop', resourceId: 'crop-1', title: 'Crop',
      description: 'Description', quantity: 4, unit: 'kg', price: 12, currency: 'INR',
    });
    expect(registry.validateResourceField).toHaveBeenCalledTimes(11);
  });

  it('rejects invalid Registry fields before persistence', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'u1' });
    registry.validateResourceField.mockImplementation((_r: string, field: string) =>
      field === 'price' ? { valid: false, errors: ['min'] } : { valid: true, value: 'x' });
    await expect(service.create('u1', UserRole.FARMER, {
      resourceType: 'livestock', resourceId: 'l1', title: 'Animal', price: -1,
    })).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('rejects a missing marketplace resource', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue(null);
    prisma.crop.findFirst.mockResolvedValue(null);
    await expect(service.create('u1', UserRole.FARMER, {
      resourceType: 'crop', resourceId: 'missing', title: 'Crop',
    })).rejects.toThrow(NotFoundException);
  });

  it('uses the current listing seller as the authorization owner on update', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1' });
    await service.update('seller-1', UserRole.FARMER, 'listing-1', { title: 'Updated' });
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({
      action: 'UPDATE', resourceId: 'listing-1', ownerId: 'seller-1',
    }));
    expect(audit.createInTransaction).toHaveBeenCalled();
  });

  it('rejects update of an archived listing', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue(null);
    await expect(service.update('seller-1', UserRole.FARMER, 'listing-1', { title: 'Updated' }))
      .rejects.toThrow('Marketplace listing not found.');
  });

  it('publishes atomically and records audit', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1' });
    await service.publish('seller-1', UserRole.FARMER, 'listing-1');
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'PUBLISH' }));
  });
  it('archives atomically and records delete audit', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1' });
    await service.archive('seller-1', UserRole.FARMER, 'listing-1');
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'DELETE' }));
  });

  it('serves category choices from the central Registry field definition', () => {
    registry.getField.mockReturnValue({ validation: { enumValues: ['PRODUCE', 'OTHER'] } });
    expect(service.getCategories()).toEqual(['PRODUCE', 'OTHER']);
    expect(registry.getField).toHaveBeenCalledWith('marketplaceListingCategory');
  });

  it('rejects browse categories that are not allowed by Registry', async () => {
    registry.validateResourceField.mockReturnValue({ valid: false, errors: ['enum'] });
    await expect(service.findPublished('active', 'UNREGISTERED')).rejects.toThrow(BadRequestException);
    expect(prisma.marketplaceListing.findMany).not.toHaveBeenCalled();
  });

  it('lists only published non-deleted listings publicly', async () => {
    prisma.marketplaceListing.findMany.mockResolvedValue([{ id: 'published-1' }]);
    await expect(service.findPublished()).resolves.toEqual([{ id: 'published-1' }]);
    expect(prisma.marketplaceListing.findMany).toHaveBeenCalledWith({
      where: { status: 'PUBLISHED', deletedAt: null, publishedAt: { not: null } },
      include: { seller: { select: { id: true, name: true, isVerified: true, userType: true, marketplaceSellerProfile: { select: { displayName: true, bio: true, regionLabel: true, contactPreference: true, publicPhone: true, showPhone: true } }, marketplaceRestrictions: { where: { scope: 'CAUTION', status: 'ACTIVE', startsAt: { lte: expect.any(Date) }, OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }] }, select: { cautionRating: true, expiresAt: true }, orderBy: { createdAt: 'desc' }, take: 1 } } } },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    });
  });

  it('lists only active listings owned by the requesting user', async () => {
    prisma.marketplaceListing.findMany.mockResolvedValue([{ id: 'mine-1' }]);
    await expect(service.findMine('seller-1', UserRole.FARMER)).resolves.toEqual([{ id: 'mine-1' }]);
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({
      action: 'READ', ownerId: 'seller-1',
    }));
  });

  it('requires confirmed crop and location context for agricultural input orders', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-input-1', sellerId: 'seller-1', category: 'FARM_INPUTS', title: 'Urea fertilizer', description: 'Agricultural input', offeringType: 'PRODUCT', quantity: 20, price: 15, currency: 'INR', status: 'PUBLISHED' });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-input-1', { quantity: 2 })).rejects.toMatchObject({
      response: expect.objectContaining({ contextPolicyKey: 'AGRI_INPUT_USAGE', missingFields: ['intendedCrop', 'region'] }),
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires rental context and rejects an end date before the start date', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({
      id: 'listing-rental-1', sellerId: 'seller-1', category: 'EQUIPMENT',
      title: 'Tractor rental', description: 'Daily rental', offeringType: 'RENTAL',
      quantity: 2, price: 2500, currency: 'INR', status: 'PUBLISHED',
    });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-rental-1', { quantity: 1 }))
      .rejects.toMatchObject({
        response: expect.objectContaining({ contextPolicyKey: 'RENTAL_BOOKING', missingFields: ['startDate', 'endDate', 'useLocation'] }),
      });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-rental-1', {
      quantity: 1,
      contextAnswers: { startDate: '2026-11-05', endDate: '2026-11-03', useLocation: 'Warangal' },
    } as any)).rejects.toThrow('Rental end date must be on or after the start date.');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('creates a typed rental request with the order and confirms it only after the seller accepts', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({
      id: 'listing-rental-1', sellerId: 'seller-1', category: 'EQUIPMENT',
      title: 'Tractor rental', description: 'Daily rental', offeringType: 'RENTAL',
      quantity: 2, price: 2500, currency: 'INR', status: 'PUBLISHED',
    });
    const created = await service.createOrder('buyer-1', UserRole.FARMER, 'listing-rental-1', {
      quantity: 1,
      contextAnswers: { startDate: '2026-11-05', endDate: '2026-11-07', useLocation: 'Warangal' },
    } as any);
    expect(created).toMatchObject({ bookingRequest: { kind: 'RENTAL', status: 'REQUESTED', useLocation: 'Warangal' } });
    expect(txBookingRequestCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ kind: 'RENTAL', startDate: new Date('2026-11-05T00:00:00.000Z'), endDate: new Date('2026-11-07T00:00:00.000Z') }) }));

    prisma.marketplaceOrder.findUnique.mockResolvedValue({
      id: 'order-rental-1', listingId: 'listing-rental-1', buyerId: 'buyer-1', sellerId: 'seller-1',
      status: 'PENDING', quantity: 1, unitPrice: 2500, offerPrice: null, currency: 'INR',
      pricingSnapshot: { category: 'EQUIPMENT' }, buyerJurisdictionCode: null,
    });
    txBookingRequestFindUnique.mockResolvedValue({
      id: 'booking-1', orderId: 'order-rental-1', listingId: 'listing-rental-1', kind: 'RENTAL',
      status: 'REQUESTED', startDate: new Date('2026-11-05T00:00:00.000Z'), endDate: new Date('2026-11-07T00:00:00.000Z'),
    });
    await service.acceptOrder('seller-1', UserRole.FARMER, 'order-rental-1', {});
    expect(txQueryRawUnsafe).toHaveBeenCalled();
    expect(txBookingRequestUpdate).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'booking-1' }, data: expect.objectContaining({ status: 'CONFIRMED' }) }));
  });

  it('rejects a rental acceptance when its dates overlap a confirmed reservation', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({
      id: 'order-rental-2', listingId: 'listing-rental-1', buyerId: 'buyer-2', sellerId: 'seller-1',
      status: 'PENDING', quantity: 1, unitPrice: 2500, offerPrice: null, currency: 'INR',
      pricingSnapshot: { category: 'EQUIPMENT' }, buyerJurisdictionCode: null,
    });
    txBookingRequestFindUnique.mockResolvedValue({
      id: 'booking-2', orderId: 'order-rental-2', listingId: 'listing-rental-1', kind: 'RENTAL',
      status: 'REQUESTED', startDate: new Date('2026-11-06T00:00:00.000Z'), endDate: new Date('2026-11-08T00:00:00.000Z'),
    });
    txBookingRequestFindFirst.mockResolvedValue({ id: 'booking-existing' });
    await expect(service.acceptOrder('seller-1', UserRole.FARMER, 'order-rental-2', {}))
      .rejects.toThrow('overlap an already confirmed reservation');
  });

  it('sanitizes agricultural context to allow-listed fields and records its confirmation provenance', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({
      id: 'listing-input-1', sellerId: 'seller-1', category: 'FARM_INPUTS',
      title: 'Urea fertilizer', description: 'Agricultural input', offeringType: 'PRODUCT',
      quantity: 20, price: 15, currency: 'INR', status: 'PUBLISHED',
    });
    let createdData: any;
    const orderCreate = jest.fn().mockImplementation(({ data }: any) => {
      createdData = data;
      return { id: 'order-context-1', status: 'PENDING', ...data };
    });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({
      marketplaceOrder: { create: orderCreate },
      notification: {
        create: jest.fn().mockResolvedValue({ id: 'notification-1' }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'notification-1' }),
      },
    }));

    await service.createOrder('buyer-1', UserRole.FARMER, 'listing-input-1', {
      quantity: 2,
      contextAnswers: {
        intendedCrop: '  Paddy  ',
        region: ' Krishna District ',
        area: 2,
        areaUnit: ' acre ',
        growthStage: ' flowering ',
        purpose: ' nutrient support ',
        unregisteredField: 'must not persist',
      },
    } as any);

    expect(createdData.contextAnswers).toEqual({
      intendedCrop: 'Paddy',
      region: 'Krishna District',
      area: '2',
      areaUnit: 'acre',
      growthStage: 'flowering',
      purpose: 'nutrient support',
    });
    expect(createdData.contextAnswers).not.toHaveProperty('unregisteredField');
    expect(createdData.contextPolicySnapshot).toEqual(expect.objectContaining({
      key: 'AGRI_INPUT_USAGE',
      version: 1,
      provenance: 'USER_CONFIRMED',
      source: 'MARKETPLACE_CHECKOUT',
      capturedAt: expect.any(String),
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      actorId: 'buyer-1',
      action: 'CREATE',
      resourceType: 'marketplaceOrder',
      resourceId: 'order-context-1',
    }));
  });

  it('limits order history to orders where the caller is buyer or seller', async () => {
    prisma.marketplaceOrder.findMany.mockResolvedValue([{ id: 'order-participant-1' }]);
    await expect(service.findMyOrders('buyer-1', UserRole.FARMER)).resolves.toEqual([{ id: 'order-participant-1' }]);
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({
      user: { userId: 'buyer-1', role: UserRole.FARMER },
      module: 'marketplace',
      resource: 'marketplaceOrder',
      action: 'READ',
      ownerId: 'buyer-1',
    }));
    expect(prisma.marketplaceOrder.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { OR: [{ buyerId: 'buyer-1' }, { sellerId: 'buyer-1' }] },
      orderBy: { createdAt: 'desc' },
    }));
  });

  it('requires explicit consent and buyer ownership before linking context to farm/crop records', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({
      id: 'listing-input-1', sellerId: 'seller-1', category: 'FARM_INPUTS',
      title: 'Urea fertilizer', description: 'Agricultural input', offeringType: 'PRODUCT',
      quantity: 20, price: 15, currency: 'INR', status: 'PUBLISHED',
    });
    const contextAnswers = { intendedCrop: 'Paddy', region: 'Krishna District' };
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-input-1', {
      quantity: 2, contextAnswers, contextFarmId: 'farm-1',
    } as any)).rejects.toThrow('Explicit consent is required');
    expect(prisma.$transaction).not.toHaveBeenCalled();

    prisma.farm.findFirst.mockResolvedValue(null);
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-input-1', {
      quantity: 2, contextAnswers, consentToLinkContext: true, contextFarmId: 'farm-not-owned',
    } as any)).rejects.toThrow('active and owned by the buyer');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('persists a consented, owned crop/farm link only on the order snapshot', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({
      id: 'listing-input-1', sellerId: 'seller-1', category: 'FARM_INPUTS',
      title: 'Urea fertilizer', description: 'Agricultural input', offeringType: 'PRODUCT',
      quantity: 20, price: 15, currency: 'INR', status: 'PUBLISHED',
    });
    prisma.farm.findFirst.mockResolvedValue({ id: 'farm-1' });
    prisma.crop.findFirst.mockResolvedValue({ id: 'crop-1', farmId: 'farm-1', farm: { ownerId: 'buyer-1', deletedAt: null } });
    let createdData: any;
    const orderCreate = jest.fn().mockImplementation(({ data }: any) => {
      createdData = data;
      return { id: 'order-context-link-1', status: 'PENDING', ...data };
    });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({
      marketplaceOrder: { create: orderCreate },
      notification: {
        create: jest.fn().mockResolvedValue({ id: 'notification-1' }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'notification-1' }),
      },
    }));
    await service.createOrder('buyer-1', UserRole.FARMER, 'listing-input-1', {
      quantity: 2,
      contextAnswers: { intendedCrop: 'Paddy', region: 'Krishna District' },
      consentToLinkContext: true,
      contextFarmId: 'farm-1',
      contextCropId: 'crop-1',
    } as any);
    expect(createdData.contextFarmId).toBe('farm-1');
    expect(createdData.contextCropId).toBe('crop-1');
    expect(createdData.contextPolicySnapshot.recordLinkConsent).toEqual(expect.objectContaining({
      consented: true,
      farmId: 'farm-1',
      cropId: 'crop-1',
      scope: 'ORDER_CONTEXT_ONLY',
    }));
    expect(prisma.farm.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'farm-1', ownerId: 'buyer-1', deletedAt: null },
    }));
    expect(prisma.crop.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'crop-1', deletedAt: null } }));
  });

  it('creates an order against a published listing and records audit', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 20, price: 15, currency: 'INR', status: 'PUBLISHED' });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 3, offerPrice: 12, note: 'Deliver after harvest' })).resolves.toEqual({ id: 'order-1', status: 'PENDING' });
    expect(registry.validateResourceField).toHaveBeenCalledWith('marketplaceOrder', 'offerPrice', 12);
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({ resource: 'marketplaceOrder', action: 'CREATE', ownerId: 'buyer-1' }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ resourceType: 'marketplaceOrder', action: 'CREATE' }));
  });

  it('quotes buyer fees, seller commission and reviewed tax separately', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 20, price: 50, currency: 'INR', status: 'PUBLISHED' });
    prisma.marketplaceCommercePolicy.findUnique.mockResolvedValue({ id: 'default', version: 3, feesEnabled: true, buyerFeeBasisPoints: 500, sellerCommissionBasisPoints: 1000, taxEnabled: true, taxBasisPoints: 1800, taxReviewReference: 'review-ref-2026', currency: 'INR' });
    prisma.marketplaceFeatureFlag.findUnique.mockImplementation(({ where }: any) => ({ enabled: ['marketplace.orders', 'marketplace.buyer_fees', 'marketplace.seller_commission', 'marketplace.tax_display'].includes(where.key) }));
    const quote = await service.quoteOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 2 });
    expect(quote).toMatchObject({ subtotal: '100.00', buyerFeeAmount: '5.00', sellerCommissionAmount: '10.00', taxAmount: '18.00', buyerTotal: '123.00', sellerNet: '90.00', pricingPolicyVersion: 3, taxStatus: 'CONFIGURED_BY_REVIEW_REFERENCE' });
  });

  it('uses the best eligible wholesale tier in a buyer quote', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 500, price: 100, priceTiers: [{ minQuantity: 10, unitPrice: 90 }, { minQuantity: 25, unitPrice: 80 }, { minQuantity: 100, unitPrice: 70 }], currency: 'INR', status: 'PUBLISHED' });
    const quote = await service.quoteOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 30 });
    expect(quote).toMatchObject({ unitPrice: 80, quantity: 30, subtotal: '2400.00', buyerTotal: '2400.00' });
  });

  it('applies the highest matching wholesale tier to the created order price', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 500, price: 100, priceTiers: [{ minQuantity: 10, unitPrice: 90 }, { minQuantity: 25, unitPrice: 80 }], currency: 'INR', status: 'PUBLISHED' });
    let createdData: any;
    prisma.$transaction.mockImplementation(async (cb: any) => cb({
      marketplaceListing: { create: jest.fn().mockResolvedValue({ id: 'listing-1' }) },
      marketplaceOrder: { create: jest.fn().mockImplementation(({ data }: any) => { createdData = data; return { id: 'order-1', status: 'PENDING' }; }) },
      marketplaceReview: { create: jest.fn() }, marketplaceTrustCase: { create: jest.fn() },
      marketplaceFeatureFlag: { upsert: jest.fn() }, marketplaceRestriction: { findFirst: jest.fn().mockResolvedValue(null) },
      marketplaceCommercePolicy: { findUnique: jest.fn().mockResolvedValue(null) }, notification: { create: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({ count: 1 }), findFirst: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
    }));
    await service.createOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 30 });
    expect(createdData.unitPrice).toBe(80);
    expect(createdData.pricingSnapshot.unitPrice).toBe(80);
  });

  it('rejects duplicate wholesale tier thresholds through Registry-backed validation', async () => {
    await expect(service.create('seller-1', UserRole.FARMER, {
      category: 'PRODUCE', title: 'Bulk tomatoes', price: 100,
      priceTiers: [{ minQuantity: 10, unitPrice: 90 }, { minQuantity: 10, unitPrice: 80 }],
    } as any)).rejects.toThrow('unique and increasing');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('marks tax as requiring review instead of silently assuming tax is zero', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 20, price: 10, currency: 'INR', status: 'PUBLISHED' });
    const quote = await service.quoteOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 2 });
    expect(quote).toMatchObject({ subtotal: '20.00', buyerTotal: '20.00', taxAmount: '0.00', taxStatus: 'REVIEW_REQUIRED' });
    expect(quote.notice).toContain('provisional quote');
  });

  it('prevents buyers from ordering from their own listing', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'buyer-1', quantity: 20, status: 'PUBLISHED' });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 1 })).rejects.toThrow('own listing');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('uses the base price when the requested quantity is below the first wholesale tier', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', price: 100, priceTiers: [{ minQuantity: 10, unitPrice: 90 }], quantity: 100, currency: 'INR', status: 'PUBLISHED' });
    const quote = await service.quoteOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 5 });
    expect(quote.unitPrice).toBe(100);
    expect(quote.subtotal).toBe('500.00');
  });

  it('does not apply wholesale tiers when the feature flag is disabled', async () => {
    prisma.marketplaceFeatureFlag.findUnique.mockImplementation(({ where }: any) => where.key === 'marketplace.wholesale_pricing' ? { key: where.key, enabled: false } : null);
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', price: 100, priceTiers: [{ minQuantity: 10, unitPrice: 90 }], quantity: 100, currency: 'INR', status: 'PUBLISHED' });
    const quote = await service.quoteOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 20 });
    expect(quote.unitPrice).toBe(100);
  });

  it('rejects order quantities below the seller minimum order quantity', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 100, minOrderQuantity: 25, unit: 'kg', price: 12, currency: 'INR', status: 'PUBLISHED' });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 10 })).rejects.toThrow('seller minimum of 25 kg');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('allows a buyer order at the seller minimum quantity', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 100, minOrderQuantity: 25, unit: 'kg', price: 12, currency: 'INR', status: 'PUBLISHED' });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 25 })).resolves.toEqual({ id: 'order-1', status: 'PENDING' });
  });

  it('rejects order quantities above the listing quantity', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 2, status: 'PUBLISHED' });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 3 })).rejects.toThrow('exceeds the listed quantity');
  });

  it('allows only the order seller to accept a pending order', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'PENDING', offerPrice: 12, unitPrice: 15 });
    await expect(service.acceptOrder('buyer-1', UserRole.FARMER, 'order-1', {})).rejects.toThrow('Marketplace order not found.');
    await expect(service.acceptOrder('seller-1', UserRole.FARMER, 'order-1', {})).resolves.toEqual({ id: 'order-1', status: 'ACCEPTED' });
    expect(registry.validateResourceField).toHaveBeenCalledWith('marketplaceOrder', 'agreedUnitPrice', 12);
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ resourceType: 'marketplaceOrder', action: 'ACCEPT' }));
  });

  it('keeps sandbox payment intent creation disabled unless the explicit sandbox environment is configured', async () => {
    const priorMode = process.env.KK_MARKETPLACE_PAYMENT_MODE;
    const priorSecret = process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET;
    delete process.env.KK_MARKETPLACE_PAYMENT_MODE;
    delete process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET;
    prisma.marketplaceFeatureFlag.findUnique.mockImplementation(({ where }: any) => where.key === 'marketplace.payment_sandbox' ? { key: where.key, enabled: true } : null);
    try {
      await expect(service.createSandboxPaymentIntent('buyer-1', UserRole.FARMER, 'order-1', 'idempotency-123')).rejects.toThrow('simulation is disabled');
    } finally {
      if (priorMode === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_MODE; else process.env.KK_MARKETPLACE_PAYMENT_MODE = priorMode;
      if (priorSecret === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET; else process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = priorSecret;
    }
  });

  it('creates an idempotent sandbox-only payment intent with a quote snapshot and audit', async () => {
    const priorMode = process.env.KK_MARKETPLACE_PAYMENT_MODE;
    const priorSecret = process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET;
    process.env.KK_MARKETPLACE_PAYMENT_MODE = 'sandbox';
    process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = 'test-sandbox-secret-at-least-32-characters';
    prisma.marketplaceFeatureFlag.findUnique.mockImplementation(({ where }: any) => where.key === 'marketplace.payment_sandbox' ? { key: where.key, enabled: true } : null);
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', status: 'ACCEPTED', buyerTotal: '123.45', currency: 'INR', pricingSnapshot: { unitPrice: '100.00' } });
    try {
      const result = await service.createSandboxPaymentIntent('buyer-1', UserRole.FARMER, 'order-1', 'idempotency-123');
      expect(result).toMatchObject({ orderId: 'order-1', provider: 'sandbox', status: 'CREATED', amount: '123.45', currency: 'INR', simulationOnly: true });
      expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CREATE_MARKETPLACE_SANDBOX_PAYMENT' }));
    } finally {
      if (priorMode === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_MODE; else process.env.KK_MARKETPLACE_PAYMENT_MODE = priorMode;
      if (priorSecret === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET; else process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = priorSecret;
    }
  });

  it('verifies sandbox webhook HMAC before looking up a payment', async () => {
    const priorMode = process.env.KK_MARKETPLACE_PAYMENT_MODE;
    const priorSecret = process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET;
    process.env.KK_MARKETPLACE_PAYMENT_MODE = 'sandbox';
    process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = 'test-sandbox-secret-at-least-32-characters';
    prisma.marketplaceFeatureFlag.findUnique.mockImplementation(({ where }: any) => where.key === 'marketplace.payment_sandbox' ? { key: where.key, enabled: true } : null);
    const rawBody = Buffer.from('{"eventId":"event-12345678"}');
    try {
      await expect(service.handleSandboxPaymentWebhook(rawBody, 'sha256=' + 'a'.repeat(64), { eventId: 'event-12345678', providerPaymentId: 'sandbox_payment', status: 'CAPTURED', amount: '123.45', currency: 'INR' })).rejects.toThrow(UnauthorizedException);
      expect(prisma.marketplacePayment.findFirst).not.toHaveBeenCalled();
    } finally {
      if (priorMode === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_MODE; else process.env.KK_MARKETPLACE_PAYMENT_MODE = priorMode;
      if (priorSecret === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET; else process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = priorSecret;
    }
  });

  it('accepts a signed sandbox capture and writes equal debit/credit ledger entries without moving money', async () => {
    const priorMode = process.env.KK_MARKETPLACE_PAYMENT_MODE;
    const priorSecret = process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET;
    const secret = 'test-sandbox-secret-at-least-32-characters';
    process.env.KK_MARKETPLACE_PAYMENT_MODE = 'sandbox';
    process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = secret;
    prisma.marketplaceFeatureFlag.findUnique.mockImplementation(({ where }: any) => where.key === 'marketplace.payment_sandbox' ? { key: where.key, enabled: true } : null);
    const event = { eventId: 'evt-capture-12345678', providerPaymentId: 'sandbox_payment123', status: 'CAPTURED' as const, amount: '123.45', currency: 'INR' };
    const rawBody = Buffer.from(JSON.stringify(event));
    const signature = 'sha256=' + createHmac('sha256', secret).update(rawBody).digest('hex');
    prisma.marketplacePayment.findFirst.mockResolvedValue({ id: 'payment-1', orderId: 'order-1', provider: 'sandbox', providerPaymentId: event.providerPaymentId, amount: '123.45', currency: 'INR', status: 'AUTHORIZED' });
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', status: 'ACCEPTED' });
    try {
      const result = await service.handleSandboxPaymentWebhook(rawBody, signature, event);
      expect(result).toMatchObject({ accepted: true, replayed: false, paymentStatus: 'CAPTURED', simulationOnly: true, ledgerEntriesCreated: 2 });
      expect(txLedgerEntryCreate).toHaveBeenCalledTimes(2);
      const [debit, credit] = txLedgerEntryCreate.mock.calls.map((call: any[]) => call[0].data);
      expect([debit.direction, credit.direction].sort()).toEqual(['CREDIT', 'DEBIT']);
      expect(String(debit.amount)).toBe(String(credit.amount));
      expect(debit.amount).toBe('123.45');
      expect(credit.amount).toBe('123.45');
      expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'PROCESS_MARKETPLACE_SANDBOX_PAYMENT_EVENT', metadata: expect.objectContaining({ ledgerBalanced: true, simulationOnly: true }) }));
    } finally {
      if (priorMode === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_MODE; else process.env.KK_MARKETPLACE_PAYMENT_MODE = priorMode;
      if (priorSecret === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET; else process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = priorSecret;
    }
  });

  it('rejects a stale concurrent sandbox payment event before recording its ledger or audit', async () => {
    const priorMode = process.env.KK_MARKETPLACE_PAYMENT_MODE;
    const priorSecret = process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET;
    const secret = 'test-sandbox-secret-at-least-32-characters';
    process.env.KK_MARKETPLACE_PAYMENT_MODE = 'sandbox';
    process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = secret;
    prisma.marketplaceFeatureFlag.findUnique.mockImplementation(({ where }: any) => where.key === 'marketplace.payment_sandbox' ? { key: where.key, enabled: true } : null);
    const event = { eventId: 'evt-auth-12345678', providerPaymentId: 'sandbox_payment123', status: 'AUTHORIZED' as const, amount: '123.45', currency: 'INR' };
    const rawBody = Buffer.from(JSON.stringify(event));
    const signature = 'sha256=' + createHmac('sha256', secret).update(rawBody).digest('hex');
    prisma.marketplacePayment.findFirst.mockResolvedValue({
      id: 'payment-1',
      orderId: 'order-1',
      provider: 'sandbox',
      providerPaymentId: event.providerPaymentId,
      amount: '123.45',
      currency: 'INR',
      status: 'CREATED',
    });
    prisma.$transaction.mockImplementationOnce((cb: any) =>
      cb({
        marketplacePayment: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        marketplacePaymentEvent: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
      }),
    );

    try {
      await expect(
        service.handleSandboxPaymentWebhook(rawBody, signature, event),
      ).rejects.toThrow('state changed before this event could be committed');
      expect(audit.createInTransaction).not.toHaveBeenCalled();
      expect(txLedgerEntryCreate).not.toHaveBeenCalled();
    } finally {
      if (priorMode === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_MODE; else process.env.KK_MARKETPLACE_PAYMENT_MODE = priorMode;
      if (priorSecret === undefined) delete process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET; else process.env.KK_MARKETPLACE_PAYMENT_SANDBOX_SECRET = priorSecret;
    }
  });

  it('rejects media uploads whose file signature does not match the declared image type', async () => {
    const tempDir = join(process.cwd(), 'uploads', '.marketplace-tmp');
    mkdirSync(tempDir, { recursive: true });
    const tempPath = join(tempDir, 'marketplace-test-invalid-' + Date.now());
    writeFileSync(tempPath, Buffer.from('not an image'));
    await expect(service.saveMediaUpload('seller-1', UserRole.FARMER, { path: tempPath, size: 12, mimetype: 'image/png' }, 'image')).rejects.toThrow('content does not match');
    expect(existsSync(tempPath)).toBe(false);
  });

  it('stores a signature-validated image under a randomized public media key and audits it', async () => {
    const tempDir = join(process.cwd(), 'uploads', '.marketplace-tmp');
    mkdirSync(tempDir, { recursive: true });
    const tempPath = join(tempDir, 'marketplace-test-valid-' + Date.now());
    writeFileSync(tempPath, Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
    const result = await service.saveMediaUpload('seller-1', UserRole.FARMER, { path: tempPath, size: 8, mimetype: 'image/png' }, 'image');
    expect(result).toMatchObject({ mediaType: 'image', mimeType: 'image/png', sizeBytes: 8 });
    expect(result.url).toMatch(/^\/uploads\/marketplace\/[a-f0-9-]+\.png$/);
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'UPLOAD_MARKETPLACE_MEDIA' }));
    rmSync(join(process.cwd(), 'uploads', 'marketplace', result.url.split('/').pop()!), { force: true });
  });

  it('lets only the seller update delivery tracking on an accepted order', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED', deliveryStatus: null });
    await expect(service.updateDelivery('buyer-1', UserRole.FARMER, 'order-1', { status: 'PREPARING' })).rejects.toThrow('Marketplace order not found.');
    await expect(service.updateDelivery('seller-1', UserRole.FARMER, 'order-1', { status: 'PREPARING', carrier: 'Local transport' })).resolves.toMatchObject({ id: 'order-1' });
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'UPDATE_DELIVERY_TRACKING' }));
  });

  it('requires buyer delivery confirmation before completing a tracked order', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED', deliveryStatus: 'IN_TRANSIT' });
    await expect(service.completeOrder('seller-1', UserRole.FARMER, 'order-1', {})).rejects.toThrow('Buyer must confirm delivery');
  });

  it('allows the buyer to confirm a dispatched delivery with audit', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED', deliveryStatus: 'IN_TRANSIT' });
    await expect(service.confirmDelivery('buyer-1', UserRole.FARMER, 'order-1')).resolves.toMatchObject({ id: 'order-1' });
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CONFIRM_DELIVERY' }));
  });

  it('prevents stale delivery tracking updates from overwriting a buyer confirmation', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED', deliveryStatus: 'IN_TRANSIT' });
    const claim = jest.fn().mockResolvedValue({ count: 0 });
    const reload = jest.fn();
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({ marketplaceOrder: { updateMany: claim, findUnique: reload } }));
    await expect(service.updateDelivery('seller-1', UserRole.FARMER, 'order-1', { status: 'RETURNED' })).rejects.toThrow('Delivery state changed');
    expect(reload).not.toHaveBeenCalled();
  });

  it('prevents duplicate buyer delivery confirmation after a competing state change', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED', deliveryStatus: 'IN_TRANSIT' });
    const claim = jest.fn().mockResolvedValue({ count: 0 });
    const reload = jest.fn();
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({ marketplaceOrder: { updateMany: claim, findUnique: reload } }));
    await expect(service.confirmDelivery('buyer-1', UserRole.FARMER, 'order-1')).rejects.toThrow('Delivery state changed');
    expect(reload).not.toHaveBeenCalled();
  });

  it('lets the buyer counter a seller revision and records the negotiation audit', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', listingId: 'listing-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'PRICE_CONFIRMATION_REQUIRED', quantity: 2, unitPrice: 15, offerPrice: 12, agreedUnitPrice: 14, currency: 'INR', note: null });
    await expect(service.counterOffer('buyer-1', UserRole.FARMER, 'order-1', { counterOfferPrice: 13, note: 'Please meet halfway' })).resolves.toMatchObject({ id: 'order-1' });
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(registry.validateResourceField).toHaveBeenCalledWith('marketplaceOrder', 'offerPrice', 13);
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'COUNTER_OFFER', metadata: expect.objectContaining({ counterOfferPrice: 13 }) }));
  });

  it('prevents a stale counter-offer from overwriting a competing negotiation decision', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', listingId: 'listing-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'PRICE_CONFIRMATION_REQUIRED', quantity: 1, unitPrice: 15, currency: 'INR' });
    const claim = jest.fn().mockResolvedValue({ count: 0 });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({ marketplaceOrder: { updateMany: claim } }));
    await expect(service.counterOffer('buyer-1', UserRole.BUYER, 'order-1', { counterOfferPrice: 13 })).rejects.toThrow('negotiation state changed');
    expect(claim).toHaveBeenCalled();
  });

  it('does not allow a non-buyer to submit a counter-offer', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'PRICE_CONFIRMATION_REQUIRED', quantity: 1, unitPrice: 15, currency: 'INR' });
    await expect(service.counterOffer('seller-1', UserRole.FARMER, 'order-1', { counterOfferPrice: 13 })).rejects.toThrow('Marketplace order not found.');
  });

  it('requires buyer confirmation when seller changes the quoted price', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', listingId: 'listing-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'PENDING', quantity: 2, unitPrice: 15, offerPrice: 12, currency: 'INR' });
    const orderUpdate = jest.fn().mockResolvedValue({ id: 'order-1', status: 'PRICE_CONFIRMATION_REQUIRED' });
    const orderClaim = jest.fn().mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({
      marketplaceListing: {}, marketplaceOrder: { updateMany: orderClaim, findUnique: jest.fn().mockResolvedValue({ id: 'order-1', status: 'PRICE_CONFIRMATION_REQUIRED' }), update: orderUpdate }, marketplaceBookingRequest: { findUnique: jest.fn().mockResolvedValue(null) }, marketplaceCommercePolicy: { findUnique: jest.fn().mockResolvedValue(null) },
      notification: { create: jest.fn().mockResolvedValue({ id: 'notification-1' }), createMany: jest.fn().mockResolvedValue({ count: 1 }), findFirst: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
    }));
    const result = await service.acceptOrder('seller-1', UserRole.FARMER, 'order-1', { agreedUnitPrice: 14 });
    expect(result.status).toBe('PRICE_CONFIRMATION_REQUIRED');
    expect(orderClaim).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'order-1', status: 'PENDING', sellerId: 'seller-1' }), data: expect.objectContaining({ status: 'PRICE_CONFIRMATION_REQUIRED', agreedUnitPrice: 14 }) }));
    expect(orderUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ buyerTotal: '28.00' }) }));
  });

  it('allows only the buyer to confirm a revised price', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'PRICE_CONFIRMATION_REQUIRED' });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({
      marketplaceOrder: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUnique: jest.fn().mockResolvedValue({ id: 'order-1', status: 'ACCEPTED' }), update: jest.fn().mockResolvedValue({ id: 'order-1', status: 'ACCEPTED' }) },
      marketplaceBookingRequest: { findUnique: jest.fn().mockResolvedValue(null) },
      notification: { create: jest.fn().mockResolvedValue({ id: 'notification-1' }), createMany: jest.fn().mockResolvedValue({ count: 1 }), findFirst: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
    }));
    await expect(service.confirmOrderPrice('seller-1', UserRole.FARMER, 'order-1')).rejects.toThrow('Marketplace order not found.');
    await expect(service.confirmOrderPrice('buyer-1', UserRole.FARMER, 'order-1')).resolves.toEqual({ id: 'order-1', status: 'ACCEPTED' });
  });

  it('prevents duplicate order completion when the conditional state claim loses a race', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', listingId: 'listing-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED', quantity: 2, unitPrice: 10 });
    const orderClaim = jest.fn().mockResolvedValue({ count: 0 });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({
      marketplaceOrder: { updateMany: orderClaim },
    }));
    await expect(service.completeOrder('seller-1', UserRole.FARMER, 'order-1', {})).rejects.toThrow('state changed');
    expect(orderClaim).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'order-1', status: 'ACCEPTED', sellerId: 'seller-1' }) }));
    expect(inventory.decrementForMarketplaceSale).not.toHaveBeenCalled();
  });

  it('prevents a stale buyer price confirmation after another actor changes the order', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'PRICE_CONFIRMATION_REQUIRED' });
    const claim = jest.fn().mockResolvedValue({ count: 0 });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({ marketplaceOrder: { updateMany: claim } }));
    await expect(service.confirmOrderPrice('buyer-1', UserRole.BUYER, 'order-1')).rejects.toThrow('price state changed');
    expect(claim).toHaveBeenCalled();
  });

  it('reduces available quantity and marks a listing SOLD when the completed order exhausts stock', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', listingId: 'listing-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED', quantity: 2, unitPrice: 10 });
    const listingFindUnique = jest.fn().mockResolvedValueOnce({ id: 'listing-1', quantity: 2, status: 'PUBLISHED' }).mockResolvedValueOnce({ quantity: 0 });
    const listingUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const listingUpdate = jest.fn().mockResolvedValue({ id: 'listing-1', status: 'SOLD' });
    prisma.$transaction.mockImplementationOnce((cb: any) => cb({
      marketplaceListing: { findUnique: listingFindUnique, updateMany: listingUpdateMany, update: listingUpdate },
      marketplaceBookingRequest: { findUnique: jest.fn().mockResolvedValue(null) },
      marketplaceOrder: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUnique: jest.fn().mockResolvedValue({ id: 'order-1', status: 'COMPLETED' }), update: jest.fn().mockResolvedValue({ id: 'order-1', status: 'COMPLETED' }) },
      notification: { create: jest.fn().mockResolvedValue({ id: 'notification-1' }), createMany: jest.fn().mockResolvedValue({ count: 1 }), findFirst: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
    }));
    await service.completeOrder('seller-1', UserRole.FARMER, 'order-1', {});
    expect(listingUpdateMany).toHaveBeenCalledWith({ where: { id: 'listing-1', status: 'PUBLISHED', deletedAt: null, quantity: { gte: 2 } }, data: { quantity: { decrement: 2 } } });
    expect(listingUpdate).toHaveBeenCalledWith({ where: { id: 'listing-1' }, data: { status: 'SOLD' } });
  });

  it('delegates linked stock decrement to the Inventory domain within the order transaction', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-inventory-1', listingId: 'listing-inventory-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED', quantity: 3, unitPrice: 10 });
    const listingFindUnique = jest.fn().mockResolvedValueOnce({ id: 'listing-inventory-1', resourceType: 'inventoryItem', resourceId: 'inventory-1', quantity: 3, status: 'PUBLISHED' }).mockResolvedValueOnce({ quantity: 0 });
    const listingUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      marketplaceBookingRequest: { findUnique: jest.fn().mockResolvedValue(null) },
      marketplaceListing: { findUnique: listingFindUnique, updateMany: listingUpdateMany, update: jest.fn().mockResolvedValue({ id: 'listing-inventory-1', status: 'SOLD' }) },
      marketplaceOrder: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUnique: jest.fn().mockResolvedValue({ id: 'order-inventory-1', status: 'COMPLETED' }), update: jest.fn().mockResolvedValue({ id: 'order-inventory-1', status: 'COMPLETED' }) },
      notification: { create: jest.fn().mockResolvedValue({ id: 'notification-1' }), createMany: jest.fn().mockResolvedValue({ count: 1 }), findFirst: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
    };
    prisma.$transaction.mockImplementationOnce((cb: any) => cb(tx));
    await service.completeOrder('seller-1', UserRole.FARMER, 'order-inventory-1', {});
    expect(inventory.decrementForMarketplaceSale).toHaveBeenCalledWith(tx, {
      itemId: 'inventory-1', sellerId: 'seller-1', actorId: 'seller-1', role: UserRole.FARMER,
      orderId: 'order-inventory-1', quantity: 3,
    });
    expect(listingUpdateMany).toHaveBeenCalledWith({ where: { id: 'listing-inventory-1', status: 'PUBLISHED', deletedAt: null, quantity: { gte: 3 } }, data: { quantity: { decrement: 3 } } });
  });

  it('authorizes Marketplace order mutations before payload validation or protected order/listing reads', async () => {
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.quoteOrder('buyer-1', UserRole.BUYER, 'listing-1', { quantity: 0 } as any)).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.createOrder('buyer-1', UserRole.BUYER, 'listing-1', { quantity: 0 } as any)).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.updateDelivery('seller-1', UserRole.MERCHANT, 'order-1', {} as any)).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.confirmDelivery('buyer-1', UserRole.BUYER, 'order-1')).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.counterOffer('buyer-1', UserRole.BUYER, 'order-1', {} as any)).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.confirmOrderPrice('buyer-1', UserRole.BUYER, 'order-1')).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.acceptOrder('seller-1', UserRole.MERCHANT, 'order-1', {})).rejects.toThrow('denied');
    expect(prisma.marketplaceListing.findFirst).not.toHaveBeenCalled();
    expect(prisma.marketplaceOrder.findUnique).not.toHaveBeenCalled();
  });

  it('authorizes sandbox payment, refund and chargeback writes before protected reads', async () => {
    prisma.marketplaceFeatureFlag.findUnique.mockResolvedValue({ enabled: true });
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.createSandboxPaymentIntent('buyer-1', UserRole.BUYER, 'order-1', 'payment-key-001')).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.createSandboxRefundRequest('buyer-1', UserRole.BUYER, 'order-1', { idempotencyKey: 'refund-key-001', amount: '10.00', reason: 'Duplicate order payment' })).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.createSandboxChargeback('buyer-1', UserRole.BUYER, 'order-1', { idempotencyKey: 'chargeback-key-001', amount: '10.00', reason: 'Goods not received' })).rejects.toThrow('denied');
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.submitSandboxChargebackEvidence('seller-1', UserRole.MERCHANT, 'chargeback-1', ['https://example.test/evidence'])).rejects.toThrow('denied');
    expect(prisma.marketplaceOrder.findUnique).not.toHaveBeenCalled();
    expect(prisma.marketplaceChargeback.findUnique).not.toHaveBeenCalled();
  });

  it('submits reviews only for completed orders and keeps them pending moderation', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'COMPLETED' });
    registry.validateResourceField.mockReturnValue({ valid: true, value: 5, errors: [] });
    const result = await service.createReview('buyer-1', UserRole.FARMER, 'order-1', { rating: 5, comment: 'Good transaction' });
    expect(result).toEqual({ id: 'review-1', status: 'PENDING' });
    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({ resource: 'marketplaceReview', action: 'CREATE' }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CREATE_REVIEW', resourceType: 'marketplaceReview' }));
  });

  it('authorizes review submission before validating or reading an order', async () => {
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.createReview('buyer-1', UserRole.FARMER, 'order-1', { rating: 5 })).rejects.toThrow('denied');
    expect(registry.validateResourceField).not.toHaveBeenCalled();
    expect(prisma.marketplaceOrder.findUnique).not.toHaveBeenCalled();
  });

  it('authorizes moderation before reading a review', async () => {
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.moderateReview('admin-1', UserRole.ADMIN, 'review-1', { status: 'PUBLISHED' })).rejects.toThrow('denied');
    expect(prisma.marketplaceReview.findUnique).not.toHaveBeenCalled();
  });

  it('rejects reviews from non-participants and incomplete orders', async () => {
    registry.validateResourceField.mockReturnValue({ valid: true, value: 4, errors: [] });
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'ACCEPTED' });
    await expect(service.createReview('buyer-1', UserRole.FARMER, 'order-1', { rating: 4 })).rejects.toThrow('completed transactions');
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', status: 'COMPLETED' });
    await expect(service.createReview('stranger', UserRole.FARMER, 'order-1', { rating: 4 })).rejects.toThrow('Marketplace order not found.');
  });

  it('rejects ratings outside the 1–5 range', async () => {
    await expect(service.createReview('buyer-1', UserRole.FARMER, 'order-1', { rating: 6 })).rejects.toThrow('integer from 1 to 5');
  });

  it('moderates reviews with audit and refuses ordinary farmers', async () => {
    prisma.marketplaceReview.findUnique.mockResolvedValue({ id: 'review-1', status: 'PENDING' });
    authorization.assertCan.mockRejectedValueOnce(new Error('requires Admin'));
    await expect(service.moderateReview('farmer-1', UserRole.FARMER, 'review-1', { status: 'PUBLISHED' })).rejects.toThrow('requires Admin');
    registry.validateResourceField.mockReturnValue({ valid: true, value: 'PUBLISHED', errors: [] });
    await expect(service.moderateReview('admin-1', UserRole.ADMIN, 'review-1', { status: 'PUBLISHED' })).resolves.toEqual({ id: 'review-1', status: 'PUBLISHED' });
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'MODERATE_REVIEW', resourceType: 'marketplaceReview' }));
  });

  it('rejects a stale concurrent Marketplace review moderation decision', async () => {
    prisma.marketplaceReview.findUnique.mockResolvedValueOnce({
      id: 'review-1',
      status: 'PENDING',
    });
    prisma.$transaction.mockImplementationOnce((cb: any) =>
      cb({
        marketplaceReview: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          findUnique: jest.fn(),
        },
      }),
    );

    await expect(
      service.moderateReview('admin-1', UserRole.ADMIN, 'review-1', {
        status: 'PUBLISHED',
      }),
    ).rejects.toThrow('state changed before moderation');
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('rejects unsupported marketplace resource types', async () => {
    await expect(service.create('u1', UserRole.FARMER, {
      resourceType: 'unsupported' as any, resourceId: 'x', title: 'X',
    })).rejects.toThrow('Unsupported marketplace resource.');
  });
  it('blocks order creation for an active Marketplace restriction', async () => {
    prisma.marketplaceRestriction.findFirst.mockResolvedValue({ id: 'r1', scope: 'ORDER_CREATE', reason: 'Verified fraud concern', expiresAt: new Date(Date.now() + 86400000) });
    await expect(service.createOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 1 })).rejects.toThrow('Marketplace action is restricted');
    expect(prisma.marketplaceListing.findFirst).not.toHaveBeenCalled();
  });

  it('creates transaction-linked trust reports and derives the counterparty server-side', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', listingId: 'listing-1' });
    await service.createTrustCase('buyer-1', UserRole.FARMER, { type: 'REPORT', category: 'NON_DELIVERY', description: 'Order was not delivered', orderId: 'order-1' } as any);
    expect(prisma.marketplaceTrustCase.create).not.toHaveBeenCalled();
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CREATE_TRUST_CASE', metadata: expect.objectContaining({ targetUserId: 'seller-1' }) }));
  });

  it('requires an order reference for a Marketplace order dispute', async () => {
    await expect(service.createTrustCase('buyer-1', UserRole.FARMER, { type: 'DISPUTE', category: 'NON_DELIVERY', description: 'Order never arrived' } as any)).rejects.toThrow('must reference the related Marketplace order');
  });

  it('opens an order dispute only for a participant after the seller has acted', async () => {
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', listingId: 'listing-1', status: 'PENDING' });
    await expect(service.createTrustCase('buyer-1', UserRole.FARMER, { type: 'DISPUTE', category: 'NON_DELIVERY', description: 'Order never arrived', orderId: 'order-1' } as any)).rejects.toThrow('after the seller has acted');
    prisma.marketplaceOrder.findUnique.mockResolvedValue({ id: 'order-1', buyerId: 'buyer-1', sellerId: 'seller-1', listingId: 'listing-1', status: 'COMPLETED' });
    await expect(service.createTrustCase('buyer-1', UserRole.FARMER, { type: 'DISPUTE', category: 'QUALITY', description: 'Goods damaged', orderId: 'order-1' } as any)).resolves.toMatchObject({ id: 'case-1', status: 'OPEN' });
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CREATE_TRUST_CASE', description: 'Marketplace order dispute submitted for review', metadata: expect.objectContaining({ type: 'DISPUTE', orderId: 'order-1', targetUserId: 'seller-1' }) }));
  });

  it('allows a permanent Marketplace-wide restriction after a reviewed trust decision', async () => {
    prisma.marketplaceTrustCase.findUnique.mockResolvedValue({ id: 'case-1', type: 'REPORT', targetUserId: 'seller-1', evidenceUrls: [], status: 'OPEN' });
    const caseUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const caseFindUnique = jest.fn().mockResolvedValue({ id: 'case-1', status: 'RESOLVED' });
    const restrictionCreate = jest.fn().mockResolvedValue({ id: 'restriction-1', scope: 'MARKETPLACE_ALL', status: 'ACTIVE', expiresAt: null });
    prisma.$transaction.mockImplementationOnce((callback: any) => callback({
      marketplaceTrustCase: { updateMany: caseUpdateMany, findUnique: caseFindUnique },
      marketplaceRestriction: { create: restrictionCreate },
    }));
    const result = await service.resolveTrustCase('god-1', UserRole.FARMER, 'case-1', {
      status: 'RESOLVED',
      resolution: 'Reviewed evidence supports a Marketplace-wide restriction.',
      restrictionUserId: 'seller-1',
      restrictionScope: 'MARKETPLACE_ALL',
    } as any, 'SYSTEM_GOD');
    expect(caseUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'case-1', status: { in: ['OPEN', 'UNDER_REVIEW'] } } }));
    expect(result.restriction).toEqual(expect.objectContaining({ id: 'restriction-1', expiresAt: null }));
    expect(restrictionCreate).toHaveBeenCalledWith({ data: expect.objectContaining({
      userId: 'seller-1', scope: 'MARKETPLACE_ALL', status: 'ACTIVE', sourceCaseId: 'case-1',
    }) });
    expect(restrictionCreate.mock.calls[0][0].data).not.toHaveProperty('expiresAt');
  });

  it('allows canonical God authority to revoke an active Marketplace restriction with an atomic audit', async () => {
    const restrictionFindUnique = jest.fn()
      .mockResolvedValueOnce({ id: 'restriction-1', status: 'ACTIVE', scope: 'ORDER_CREATE', reason: 'Reviewed abuse evidence' })
      .mockResolvedValueOnce({ id: 'restriction-1', status: 'REVOKED', scope: 'ORDER_CREATE' });
    const restrictionUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementationOnce((callback: any) => callback({
      marketplaceRestriction: { findUnique: restrictionFindUnique, updateMany: restrictionUpdateMany },
    }));
    const result = await service.revokeRestriction('god-1', UserRole.FARMER, 'restriction-1', 'Review completed; restriction no longer required', 'SYSTEM_GOD');
    expect(result).toMatchObject({ id: 'restriction-1', status: 'REVOKED' });
    expect(restrictionUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'restriction-1', status: 'ACTIVE' } }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'REVOKE_MARKETPLACE_RESTRICTION' }));
  });

  it('requires expiry for cautions and narrower Marketplace restrictions', async () => {
    prisma.marketplaceTrustCase.findUnique.mockResolvedValue({ id: 'case-1', type: 'REPORT', targetUserId: 'seller-1', evidenceUrls: [], status: 'OPEN' });
    await expect(service.resolveTrustCase('admin-1', UserRole.ADMIN, 'case-1', {
      status: 'RESOLVED',
      resolution: 'Reviewed concern requires a temporary restriction.',
      restrictionUserId: 'seller-1',
      restrictionScope: 'ORDER_CREATE',
    } as any)).rejects.toThrow('Only a Marketplace-wide blacklist may be permanent');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires Super Admin authority to enable critical payment features', async () => {
    await expect(service.updateFeatureFlag('admin-1', UserRole.ADMIN, 'marketplace.payments', { enabled: true, reason: 'Provider review complete' } as any)).rejects.toThrow('Critical Marketplace features require Super Admin');
  });

  it('allows canonical God authority to change a critical Marketplace feature with an audited reason', async () => {
    const saved = await service.updateFeatureFlag('god-1', UserRole.FARMER, 'marketplace.payments', {
      enabled: true,
      reason: 'God Mode approved the isolated sandbox payment capability after provider review',
    } as any, 'SYSTEM_GOD');
    expect(saved).toEqual(expect.objectContaining({ key: 'marketplace.payments', enabled: true }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      action: 'TOGGLE_MARKETPLACE_FEATURE',
      resourceId: 'marketplace.payments',
    }));
  });

  it('prevents disabling listings while dependent order workflow is enabled', async () => {
    await expect(service.updateFeatureFlag('admin-1', UserRole.ADMIN, 'marketplace.listings', { enabled: false, reason: 'Maintenance' } as any)).rejects.toThrow('Disable dependent feature first');
  });

  it('allows a published-review recipient to post an audited response', async () => {
    prisma.marketplaceReview.findUnique.mockResolvedValue({ id: 'review-1', revieweeId: 'seller-1', reviewerId: 'buyer-1', status: 'PUBLISHED' });
    registry.validateResourceField.mockReturnValue({ valid: true, value: 'Thank you for the feedback.', errors: [] });
    await service.respondToReview('seller-1', UserRole.FARMER, 'review-1', { response: 'Thank you for the feedback.' } as any);
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'RESPOND_REVIEW', resourceType: 'marketplaceReview' }));
  });

  it('authorizes seller review responses before reading the review', async () => {
    authorization.assertCan.mockRejectedValueOnce(new Error('denied'));
    await expect(service.respondToReview('seller-1', UserRole.FARMER, 'review-1', { response: 'Thank you.' } as any)).rejects.toThrow('denied');
    expect(prisma.marketplaceReview.findUnique).not.toHaveBeenCalled();
  });

  it('blocks quotes for a seller under an active Marketplace-wide restriction', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', quantity: 5, price: 10, currency: 'INR', status: 'PUBLISHED' });
    prisma.marketplaceRestriction.findFirst.mockImplementation(({ where }: any) => where.scope === 'MARKETPLACE_ALL' ? { id: 'restriction-1' } : null);
    await expect(service.quoteOrder('buyer-1', UserRole.FARMER, 'listing-1', { quantity: 1 })).rejects.toThrow('Marketplace listing not found');
  });

  it('requires a meaningful reason before changing Marketplace commerce policy', async () => {
    await expect(service.updateCommercePolicy('admin-1', UserRole.ADMIN, { feesEnabled: true, reason: 'short' } as any))
      .rejects.toThrow('A meaningful Marketplace commerce-policy change reason (8-500 characters) is required.');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reserves tax policy changes for Super Admin/God Mode', async () => {
    await expect(service.updateCommercePolicy('admin-1', UserRole.ADMIN, { taxEnabled: true, taxPercent: 18, taxReviewReference: 'reviewed-policy', reason: 'Tax policy review required' } as any)).rejects.toThrow('Tax policy changes require Super Admin');
  });

  it('does not expose buyer identity in public listing Q&A', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1' });
    prisma.marketplaceListingQuestion.findMany.mockResolvedValue([{ id: 'question-1', listingId: 'listing-1', askerId: 'private-buyer-id', answeredById: null, questionType: 'PRODUCT_QUESTION', question: 'Is this seed certified?', answer: null, visibility: 'PUBLIC', status: 'OPEN', createdAt: new Date(), answeredAt: null }]);
    const rows = await service.listListingQuestions('listing-1');
    expect(rows).toHaveLength(1);
    expect(rows[0]).not.toHaveProperty('askerId');
    expect(rows[0].question).toBe('Is this seed certified?');
  });

  it('allows only the listing owner to answer an open buyer question', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1' });
    prisma.marketplaceListingQuestion.findFirst.mockResolvedValue({ id: 'question-1', listingId: 'listing-1', askerId: 'buyer-1', visibility: 'PUBLIC', status: 'OPEN' });
    registry.validateResourceField.mockReturnValue({ valid: true, errors: [] });
    const result = await service.answerListingQuestion('seller-1', UserRole.FARMER, 'listing-1', 'question-1', 'Yes, certification details are available.');
    expect(result).toEqual(expect.objectContaining({ id: 'question-1', status: 'ANSWERED' }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'ANSWER_MARKETPLACE_LISTING_QUESTION' }));
  });

  it('stores sample requests as private enquiries and notifies the seller', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1', sellerId: 'seller-1', title: 'Paddy seed' });
    prisma.marketplaceRestriction.findFirst.mockResolvedValue(null);
    const result = await service.createListingQuestion('buyer-1', UserRole.FARMER, 'listing-1', { question: 'Can I receive a sample first?', questionType: 'SAMPLE_REQUEST' });
    expect(result).toEqual(expect.objectContaining({ id: 'question-1', visibility: 'PRIVATE', questionType: 'SAMPLE_REQUEST' }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CREATE_MARKETPLACE_LISTING_QUESTION' }));
  });

  it('validates configurable Marketplace feature limits against central allow-lists', async () => {
    registry.validateResourceField.mockReturnValue({ valid: true, value: true });
    registry.validateField.mockReturnValue({ valid: true, value: {} });
    await expect(service.updateFeatureFlag('admin-1', UserRole.ADMIN, 'marketplace.listing_qa', { enabled: true, reason: 'Set safe Q&A limits', configuration: { maxQuestionLength: 3000 } })).rejects.toThrow('between 5 and 2000');
    await expect(service.updateFeatureFlag('admin-1', UserRole.ADMIN, 'marketplace.listing_qa', { enabled: true, reason: 'Reject unknown option', configuration: { unsupportedLimit: 3 } })).rejects.toThrow('Unsupported feature configuration key');
    expect(prisma.marketplaceFeatureFlag.upsert).not.toHaveBeenCalled();
  });

  it('publishes safe default feature states without enabling payments', async () => {
    const flags = await service.getPublicFeatureFlags();
    expect(flags.find((item: any) => item.key === 'marketplace.listings')?.enabled).toBe(true);
    expect(flags.find((item: any) => item.key === 'marketplace.payments')?.enabled).toBe(false);
    expect(flags.find((item: any) => item.key === 'marketplace.refunds')?.enabled).toBe(false);
    expect(flags.find((item: any) => item.key === 'marketplace.inventory_workspace')?.enabled).toBe(true);
    expect(flags.find((item: any) => item.key === 'marketplace.finance_workspace')?.enabled).toBe(true);
  });

  it('allows Admin to turn off the Marketplace Inventory workspace with an audited reason', async () => {
    const saved = await service.updateFeatureFlag('admin-1', UserRole.ADMIN, 'marketplace.inventory_workspace', {
      enabled: false,
      reason: 'Temporarily disable Inventory workspace for maintenance',
    } as any);
    expect(saved).toEqual(expect.objectContaining({ key: 'marketplace.inventory_workspace', enabled: false }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      action: 'TOGGLE_MARKETPLACE_FEATURE',
      resourceId: 'marketplace.inventory_workspace',
    }));
  });

});
