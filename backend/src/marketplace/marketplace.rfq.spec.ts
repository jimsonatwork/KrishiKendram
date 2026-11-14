import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { MarketplaceService } from './marketplace.service';

describe('Marketplace RFQ lifecycle', () => {
  let service: MarketplaceService;
  const tx: any = {
    marketplaceRFQ: {
      create: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    marketplaceRFQResponse: {
      upsert: jest.fn(),
      updateMany: jest.fn(),
      findUnique: jest.fn(),
    },
  };
  const prisma: any = {
    marketplaceFeatureFlag: {
      findUnique: jest.fn().mockResolvedValue({ enabled: true }),
    },
    marketplaceRFQ: { findUnique: jest.fn() },
    marketplaceRFQResponse: { findUnique: jest.fn() },
    $transaction: jest.fn((callback: (client: any) => Promise<unknown>) =>
      callback(tx),
    ),
  };
  const authorization = { assertCan: jest.fn().mockResolvedValue(undefined) };
  const audit = { createInTransaction: jest.fn().mockResolvedValue(undefined) };
  const registry: any = {
    getField: jest
      .fn()
      .mockReturnValue({ validation: { enumValues: ['CROP', 'LIVESTOCK'] } }),
    validateResourceField: jest.fn(
      (_resource: string, _field: string, value: unknown) => ({
        valid: true,
        value,
        errors: [],
      }),
    ),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.marketplaceFeatureFlag.findUnique.mockResolvedValue({
      enabled: true,
    });
    prisma.$transaction.mockImplementation(
      (callback: (client: any) => Promise<unknown>) => callback(tx),
    );
    registry.getField.mockReturnValue({
      validation: { enumValues: ['CROP', 'LIVESTOCK'] },
    });
    registry.validateResourceField.mockImplementation(
      (_resource: string, _field: string, value: unknown) => ({
        valid: true,
        value,
        errors: [],
      }),
    );
    service = new MarketplaceService(
      prisma,
      authorization as any,
      audit as any,
      registry,
      {} as any,
    );
  });

  it('creates a Registry-validated buyer RFQ with actor audit in one transaction', async () => {
    tx.marketplaceRFQ.create.mockResolvedValue({
      id: 'rfq-1',
      buyerId: 'buyer-1',
      status: 'OPEN',
    });
    const result = await service.createRFQ('buyer-1', UserRole.FARMER, {
      title: 'Paddy procurement',
      category: 'CROP',
      description: 'Need quality paddy in bulk for local procurement.',
      quantity: 100,
      unit: 'quintal',
    } as any);
    expect(result).toMatchObject({ id: 'rfq-1', status: 'OPEN' });
    expect(authorization.assertCan).toHaveBeenCalledWith(
      expect.objectContaining({
        resource: 'marketplaceRFQ',
        action: 'CREATE',
        ownerId: 'buyer-1',
      }),
    );
    expect(authorization.assertCan.mock.invocationCallOrder[0]).toBeLessThan(
      registry.validateResourceField.mock.invocationCallOrder[0],
    );
    expect(registry.validateResourceField).toHaveBeenCalledWith(
      'marketplaceRFQ',
      'quantity',
      100,
    );
    expect(audit.createInTransaction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ action: 'CREATE_MARKETPLACE_RFQ' }),
    );
  });

  it('rechecks RFQ openness inside the seller response transaction', async () => {
    prisma.marketplaceRFQ.findUnique.mockResolvedValue({
      id: 'rfq-1',
      buyerId: 'buyer-1',
      status: 'OPEN',
    });
    tx.marketplaceRFQ.findUnique.mockResolvedValue({
      id: 'rfq-1',
      status: 'CANCELLED',
    });
    await expect(
      service.respondToRFQ('seller-1', UserRole.FARMER, 'rfq-1', {
        unitPrice: 10,
        availableQuantity: 20,
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(authorization.assertCan).toHaveBeenCalledWith(
      expect.objectContaining({
        resource: 'marketplaceRFQResponse',
        action: 'CREATE',
        ownerId: 'seller-1',
      }),
    );
    expect(tx.marketplaceRFQResponse.upsert).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('claims both the submitted quotation and open RFQ before awarding', async () => {
    prisma.marketplaceRFQResponse.findUnique.mockResolvedValue({
      id: 'response-1',
      rfqId: 'rfq-1',
      status: 'SUBMITTED',
      validUntil: null,
      rfq: { id: 'rfq-1', buyerId: 'buyer-1', status: 'OPEN' },
    });
    tx.marketplaceRFQResponse.updateMany.mockResolvedValue({ count: 1 });
    tx.marketplaceRFQ.updateMany.mockResolvedValue({ count: 1 });
    tx.marketplaceRFQResponse.findUnique.mockResolvedValue({
      id: 'response-1',
      status: 'ACCEPTED',
    });
    const result = await service.decideRFQResponse(
      'buyer-1',
      UserRole.FARMER,
      'rfq-1',
      'response-1',
      {
        status: 'ACCEPTED',
        reason:
          'Supplier quotation meets the requested quality and delivery terms.',
      } as any,
    );
    expect(result).toMatchObject({
      rfqStatus: 'AWARDED',
      response: { status: 'ACCEPTED' },
    });
    expect(authorization.assertCan).toHaveBeenCalledWith(
      expect.objectContaining({
        resource: 'marketplaceRFQ',
        action: 'UPDATE',
        ownerId: 'buyer-1',
        resourceId: 'rfq-1',
      }),
    );
    expect(tx.marketplaceRFQResponse.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'response-1',
          rfqId: 'rfq-1',
          status: 'SUBMITTED',
          OR: [{ validUntil: null }, { validUntil: { gt: expect.any(Date) } }],
        }),
      }),
    );
    expect(tx.marketplaceRFQ.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'rfq-1', buyerId: 'buyer-1', status: 'OPEN' },
        data: { status: 'AWARDED' },
      }),
    );
    expect(audit.createInTransaction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ action: 'DECIDE_MARKETPLACE_RFQ_RESPONSE' }),
    );
  });

  it('rejects an award if another buyer action already closed the RFQ', async () => {
    prisma.marketplaceRFQResponse.findUnique.mockResolvedValue({
      id: 'response-1',
      rfqId: 'rfq-1',
      status: 'SUBMITTED',
      validUntil: null,
      rfq: { id: 'rfq-1', buyerId: 'buyer-1', status: 'OPEN' },
    });
    tx.marketplaceRFQResponse.updateMany.mockResolvedValue({ count: 1 });
    tx.marketplaceRFQ.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.decideRFQResponse(
        'buyer-1',
        UserRole.FARMER,
        'rfq-1',
        'response-1',
        {
          status: 'ACCEPTED',
          reason:
            'Supplier quotation meets the requested quality and delivery terms.',
        } as any,
      ),
    ).rejects.toThrow('already awarded or cancelled');
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('rejects an unsupported RFQ decision status before loading quotation data', async () => {
    await expect(service.decideRFQResponse(
      'buyer-1',
      UserRole.FARMER,
      'rfq-1',
      'response-1',
      { status: 'AWARDED', reason: 'This is a valid reason for the decision.' } as any,
    )).rejects.toThrow('RFQ decision must be ACCEPTED or REJECTED.');
    expect(prisma.marketplaceRFQResponse.findUnique).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechecks quotation expiry in the atomic response claim to close the expiry race', async () => {
    prisma.marketplaceRFQResponse.findUnique.mockResolvedValue({
      id: 'response-1',
      rfqId: 'rfq-1',
      status: 'SUBMITTED',
      validUntil: new Date(Date.now() + 60_000),
      rfq: { id: 'rfq-1', buyerId: 'buyer-1', status: 'OPEN' },
    });
    tx.marketplaceRFQResponse.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.decideRFQResponse(
      'buyer-1',
      UserRole.FARMER,
      'rfq-1',
      'response-1',
      { status: 'ACCEPTED', reason: 'Supplier quotation meets quality and delivery terms.' } as any,
    )).rejects.toThrow('This RFQ quotation was already decided.');
    expect(tx.marketplaceRFQResponse.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        status: 'SUBMITTED',
        OR: [{ validUntil: null }, { validUntil: { gt: expect.any(Date) } }],
      }),
    }));
    expect(tx.marketplaceRFQ.updateMany).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('cancels an open RFQ and closes outstanding seller responses atomically', async () => {
    prisma.marketplaceRFQ.findUnique.mockResolvedValue({
      id: 'rfq-1',
      buyerId: 'buyer-1',
      status: 'OPEN',
    });
    tx.marketplaceRFQ.updateMany.mockResolvedValue({ count: 1 });
    tx.marketplaceRFQResponse.updateMany.mockResolvedValue({ count: 2 });
    tx.marketplaceRFQ.findUnique.mockResolvedValue({
      id: 'rfq-1',
      status: 'CANCELLED',
    });
    const result = await service.cancelRFQ(
      'buyer-1',
      UserRole.FARMER,
      'rfq-1',
      'Procurement requirements changed after internal review.',
    );
    expect(authorization.assertCan).toHaveBeenCalledWith(
      expect.objectContaining({
        resource: 'marketplaceRFQ',
        action: 'UPDATE',
        ownerId: 'buyer-1',
        resourceId: 'rfq-1',
      }),
    );
    expect(result).toMatchObject({ id: 'rfq-1', status: 'CANCELLED' });
    expect(tx.marketplaceRFQResponse.updateMany).toHaveBeenCalledWith({
      where: { rfqId: 'rfq-1', status: 'SUBMITTED' },
      data: { status: 'REJECTED' },
    });
    expect(audit.createInTransaction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ action: 'CANCEL_MARKETPLACE_RFQ' }),
    );
  });

  it('authorizes RFQ creation before validating caller-supplied fields', async () => {
    authorization.assertCan.mockRejectedValueOnce(
      new ForbiddenException('denied'),
    );
    await expect(
      service.createRFQ('buyer-1', UserRole.FARMER, {} as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(registry.validateResourceField).not.toHaveBeenCalled();
    expect(tx.marketplaceRFQ.create).not.toHaveBeenCalled();
  });

  it('authorizes seller quotation submission before reading RFQ or validating its payload', async () => {
    authorization.assertCan.mockRejectedValueOnce(
      new ForbiddenException('denied'),
    );
    await expect(
      service.respondToRFQ('seller-1', UserRole.FARMER, 'rfq-1', {} as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.marketplaceRFQ.findUnique).not.toHaveBeenCalled();
    expect(registry.validateResourceField).not.toHaveBeenCalled();
  });

  it('authorizes buyer RFQ decisions before reading quotation data', async () => {
    authorization.assertCan.mockRejectedValueOnce(
      new ForbiddenException('denied'),
    );
    await expect(
      service.decideRFQResponse(
        'buyer-1',
        UserRole.FARMER,
        'rfq-1',
        'response-1',
        {} as any,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.marketplaceRFQResponse.findUnique).not.toHaveBeenCalled();
  });

  it('authorizes RFQ cancellation before reading the RFQ', async () => {
    authorization.assertCan.mockRejectedValueOnce(
      new ForbiddenException('denied'),
    );
    await expect(
      service.cancelRFQ(
        'buyer-1',
        UserRole.FARMER,
        'rfq-1',
        'Procurement requirements changed after internal review.',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.marketplaceRFQ.findUnique).not.toHaveBeenCalled();
  });

  it('rejects cancellation if the RFQ has already been awarded', async () => {
    prisma.marketplaceRFQ.findUnique.mockResolvedValue({
      id: 'rfq-1',
      buyerId: 'buyer-1',
      status: 'OPEN',
    });
    tx.marketplaceRFQ.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.cancelRFQ(
        'buyer-1',
        UserRole.FARMER,
        'rfq-1',
        'Procurement requirements changed after internal review.',
      ),
    ).rejects.toThrow('already awarded, cancelled or changed');
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });
});
