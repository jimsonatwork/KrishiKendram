import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { MarketplaceService } from './marketplace.service';

describe('Marketplace profile governance', () => {
  let service: MarketplaceService;
  const tx = {
    systemSetting: {
      findUnique: jest.fn().mockResolvedValue({ value: { defaultVisible: true, rules: [] } }),
      upsert: jest.fn().mockResolvedValue({ id: 'setting-1' }),
    },
  };
  const prisma: any = {
    user: { findUnique: jest.fn().mockResolvedValue({ role: UserRole.ADMIN, authorityTier: null, status: 'ACTIVE' }) },
    systemSetting: { findUnique: jest.fn() },
    $transaction: jest.fn((callback: (client: any) => Promise<unknown>) => callback(tx)),
  };
  const audit = { createInTransaction: jest.fn().mockResolvedValue(undefined) };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN, authorityTier: null, status: 'ACTIVE' });
    tx.systemSetting.findUnique.mockResolvedValue({ value: { defaultVisible: true, rules: [] } });
    prisma.$transaction.mockImplementation((callback: (client: any) => Promise<unknown>) => callback(tx));
    service = new MarketplaceService(prisma, {} as any, audit as any, {} as any, {} as any);
  });

  it('updates seller visibility policy and writes audit in the same transaction', async () => {
    const result = await service.updateSellerProfileVisibilityPolicy('admin-1', {
      defaultVisible: false,
      rules: [{ visible: true, modules: ['marketplace'], categories: ['CROP'] }],
      reason: 'Align public seller visibility with marketplace privacy policy',
    });
    expect(result).toMatchObject({ defaultVisible: false, rules: [{ visible: true, modules: ['marketplace'] }] });
    expect(tx.systemSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { key: 'marketplace.sellerProfileVisibility.policy' },
      update: expect.objectContaining({ value: expect.objectContaining({ defaultVisible: false }) }),
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      actorId: 'admin-1',
      action: 'UPDATE_SELLER_PROFILE_VISIBILITY_POLICY',
    }));
  });

  it('rejects a missing or too-short audit reason before mutation', async () => {
    await expect(service.updateSellerProfileVisibilityPolicy('admin-1', {
      defaultVisible: true, rules: [], reason: 'short',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects inactive or non-admin actors', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ role: UserRole.FARMER, authorityTier: null, status: 'ACTIVE' });
    await expect(service.updateSellerProfileVisibilityPolicy('farmer-1', {
      defaultVisible: true, rules: [], reason: 'Valid governance reason',
    })).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
