import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MarketplaceService } from './marketplace.service';

describe('Marketplace shopping profile and visitor analytics', () => {
  const prisma: any = {
    marketplaceFeatureFlag: { findUnique: jest.fn().mockResolvedValue({ enabled: true }) },
    marketplaceBuyerProfile: { findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() },
    marketplaceListing: { findFirst: jest.fn() },
    marketplaceListingViewEvent: { findFirst: jest.fn(), create: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const audit: any = { create: jest.fn().mockResolvedValue({ id: 'audit-1' }), createInTransaction: jest.fn().mockResolvedValue(undefined) };
  const buyerProfileRegistry: any = {
    validateResourceField: jest.fn((_resource: string, field: string, value: unknown) => {
      const enums: Record<string, string[]> = {
        buyerType: ['FARMER', 'BUSINESS', 'COMMISSION_AGENT', 'BROKER', 'HOUSEHOLD', 'INPUT_RETAILER', 'SERVICE_PROVIDER', 'OTHER'],
        purchasePurpose: ['FARMING', 'BUSINESS_USE', 'RESALE', 'COMMISSION', 'BROKERAGE', 'HOUSEHOLD', 'MIXED'],
        moduleTargets: ['marketplace', 'farms', 'crops', 'livestock', 'inventory', 'finance'],
      };
      let valid = true;
      if (enums[field]) valid = typeof value === 'string' ? enums[field].includes(value) : Array.isArray(value) && value.every(item => typeof item === 'string' && enums[field].includes(item));
      if (field === 'crossModuleConsent') valid = typeof value === 'boolean';
      if (field === 'cropInterests') valid = Array.isArray(value) && value.length <= 30 && value.every(item => typeof item === 'string' && item.length <= 80);
      if (field === 'businessName') valid = value === null || (typeof value === 'string' && value.length <= 160);
      if (field === 'regionLabel') valid = value === null || (typeof value === 'string' && value.length <= 160);
      if (field === 'operationScale') valid = value === null || (typeof value === 'string' && value.length <= 80);
      return { valid, value, errors: valid ? [] : ['invalid'] };
    }),
  };
  let service: MarketplaceService;
  const transaction = { marketplaceBuyerProfile: prisma.marketplaceBuyerProfile };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback: (tx: any) => Promise<unknown>) => callback(transaction));
    service = new MarketplaceService(prisma, {} as any, audit, buyerProfileRegistry, {} as any);
  });

  it('saves a buyer persona and only allows selected modules when consent is explicit', async () => {
    prisma.marketplaceBuyerProfile.findUnique.mockResolvedValue(null);
    prisma.marketplaceBuyerProfile.upsert.mockImplementation(({ create }: any) => ({ id: 'profile-1', ...create }));
    const result = await service.saveBuyerProfile('buyer-1', {
      buyerType: 'COMMISSION_AGENT', purchasePurpose: 'COMMISSION',
      cropInterests: ['paddy', 'paddy', ' cotton '],
      crossModuleConsent: true, moduleTargets: ['crops', 'finance'],
    });
    expect(result.profile).toMatchObject({
      buyerType: 'COMMISSION_AGENT', purchasePurpose: 'COMMISSION',
      cropInterests: ['paddy', 'cotton'], moduleTargets: ['crops', 'finance'],
      crossModuleConsent: true,
    });
    expect(result.profile.consentAt).toBeInstanceOf(Date);
    expect(buyerProfileRegistry.validateResourceField).toHaveBeenCalledWith('marketplaceBuyerProfile', 'moduleTargets', ['crops', 'finance']);
    expect(audit.createInTransaction).toHaveBeenCalledWith(transaction, expect.objectContaining({
      actorId: 'buyer-1', action: 'MARKETPLACE_BUYER_PROFILE_UPDATED',
    }));
  });

  it('does not enable cross-module sharing when consent is absent', async () => {
    prisma.marketplaceBuyerProfile.findUnique.mockResolvedValue(null);
    prisma.marketplaceBuyerProfile.upsert.mockImplementation(({ create }: any) => ({ id: 'profile-2', ...create }));
    const result = await service.saveBuyerProfile('buyer-1', {
      buyerType: 'FARMER', purchasePurpose: 'FARMING',
      crossModuleConsent: false, moduleTargets: ['farms', 'finance'],
    });
    expect(result.crossModuleConsent).toBe(false);
    expect(result.profile.moduleTargets).toEqual([]);
    expect(result.profile.consentAt).toBeNull();
  });

  it('rejects invalid buyer personas and purposes', async () => {
    await expect(service.saveBuyerProfile('buyer-1', { buyerType: 'UNKNOWN', purchasePurpose: 'FARMING' }))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(service.saveBuyerProfile('buyer-1', { buyerType: 'FARMER', purchasePurpose: 'UNKNOWN' }))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects unsupported cross-module targets instead of silently dropping them', async () => {
    await expect(service.saveBuyerProfile('buyer-1', {
      crossModuleConsent: true,
      moduleTargets: ['external-system'],
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('only returns profile context to modules the user explicitly selected', async () => {
    prisma.marketplaceBuyerProfile.findUnique.mockResolvedValue({
      buyerType: 'BUSINESS', purchasePurpose: 'BUSINESS_USE', businessName: 'Seed Shop',
      regionLabel: 'Guntur', operationScale: 'MEDIUM', cropInterests: ['paddy'],
      moduleTargets: ['inventory'], crossModuleConsent: true,
    });
    expect(await service.getBuyerProfileContext('buyer-1', 'inventory')).toMatchObject({
      available: true, module: 'inventory', context: { buyerType: 'BUSINESS', cropInterests: ['paddy'] },
    });
    expect(await service.getBuyerProfileContext('buyer-1', 'finance')).toMatchObject({
      available: false, module: 'finance',
    });
    await expect(service.getBuyerProfileContext('buyer-1', 'external')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('revokes cross-module sharing without deleting the Marketplace profile', async () => {
    prisma.marketplaceBuyerProfile.findUnique.mockResolvedValue({ id: 'profile-1', crossModuleConsent: true });
    prisma.marketplaceBuyerProfile.update.mockImplementation(({ data }: any) => ({ id: 'profile-1', ...data }));
    const result = await service.revokeBuyerProfileCrossModuleConsent('buyer-1');
    expect(result.crossModuleConsent).toBe(false);
    expect(result.profile.moduleTargets).toEqual([]);
    expect(result.profile.consentRevokedAt).toBeInstanceOf(Date);
    expect(prisma.marketplaceBuyerProfile.update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'buyer-1' } }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(transaction, expect.objectContaining({
      actorId: 'buyer-1',
      action: 'REVOKE_MARKETPLACE_BUYER_PROFILE_CROSS_MODULE_CONSENT',
    }));
  });

  it('counts unique anonymous sessions in the last hour without storing the session key', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue({ id: 'listing-1' });
    prisma.marketplaceListingViewEvent.findFirst.mockResolvedValue(null);
    prisma.marketplaceListingViewEvent.create.mockResolvedValue({ id: 'view-1' });
    prisma.marketplaceListingViewEvent.findMany.mockResolvedValue([{ sessionHash: 'hash-a' }, { sessionHash: 'hash-b' }]);
    const result = await service.recordListingView('listing-1', 'anonymous-session-key-123456');
    expect(result).toMatchObject({ listingId: 'listing-1', visitorsLastHour: 2, windowMinutes: 60 });
    const event = prisma.marketplaceListingViewEvent.create.mock.calls[0][0].data;
    expect(event.sessionHash).not.toContain('anonymous-session-key');
    expect(event).not.toHaveProperty('ipAddress');
    expect(prisma.marketplaceListingViewEvent.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ listingId: 'listing-1', viewedAt: expect.any(Object) }),
      distinct: ['sessionHash'],
    }));
  });

  it('returns last-hour unique visitor counts for published listings as a batch', async () => {
    prisma.marketplaceListingViewEvent.findMany.mockResolvedValue([
      { listingId: 'listing-a', sessionHash: 'hash-1' },
      { listingId: 'listing-a', sessionHash: 'hash-2' },
      { listingId: 'listing-b', sessionHash: 'hash-3' },
    ]);
    expect(await service.getListingViewCounts()).toMatchObject({
      counts: { 'listing-a': 2, 'listing-b': 1 },
      windowMinutes: 60,
    });
    expect(prisma.marketplaceListingViewEvent.findMany).toHaveBeenCalledWith(expect.objectContaining({
      distinct: ['listingId', 'sessionHash'],
      where: expect.objectContaining({ listing: { status: 'PUBLISHED', deletedAt: null } }),
    }));
  });

  it('does not count views for unpublished listings', async () => {
    prisma.marketplaceListing.findFirst.mockResolvedValue(null);
    await expect(service.recordListingView('draft-listing', 'anonymous-session-key-123456'))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.marketplaceListingViewEvent.create).not.toHaveBeenCalled();
  });
});
