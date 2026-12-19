import { BadRequestException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ResourceTransferRequestService } from './transfer-request.service';

describe('ResourceTransferRequestService', () => {
  const relationships = { createOwnerRelationship: jest.fn(), transferOwnerRelationship: jest.fn() } as any;
  const audit = { create: jest.fn(), createInTransaction: jest.fn() } as any;
  const tx = {
    resourceTransferRequest: { create: jest.fn(), updateMany: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
    resourceEvidence: { create: jest.fn(), findUnique: jest.fn() },
    resourceRelationship: { findFirst: jest.fn() },
    farmAsset: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    resourceMovement: { findFirst: jest.fn(), create: jest.fn() },
    resourceLineage: { create: jest.fn() },
    farm: { update: jest.fn() },
  } as any;
  const prisma = {
    resourceRelationship: { findFirst: jest.fn() },
    user: { findUnique: jest.fn() },
    resourceTransferRequest: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(),
  } as any;
  let service: ResourceTransferRequestService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ResourceTransferRequestService(prisma, relationships, audit);
    prisma.$transaction.mockImplementation((cb: any) => cb(tx));
    tx.resourceTransferRequest.updateMany.mockResolvedValue({ count: 1 });
    tx.resourceTransferRequest.update.mockResolvedValue({ id: 'request-1', status: 'COMPLETED' });
    tx.farmAsset.updateMany.mockResolvedValue({ count: 1 });
    tx.resourceRelationship.findFirst.mockResolvedValue({ id: 'owner-rel', userId: 'jim', validFrom: new Date('2026-01-01T00:00:00.000Z') });
    tx.resourceMovement.findFirst.mockResolvedValue(null);
    tx.resourceMovement.create.mockResolvedValue({ id: 'movement-1' });
    tx.resourceLineage.create.mockResolvedValue({ id: 'lineage-1' });
    relationships.createOwnerRelationship.mockResolvedValue({ id: 'target-owner-rel' });
    relationships.transferOwnerRelationship.mockResolvedValue({ id: 'transfer-movement' });
  });

  it('resolves an active member by Member ID', async () => {
    prisma.user.findFirst = jest.fn().mockResolvedValue({ id: 'cto', memberId: 'IN-1234567890', name: 'CTO' });

    await expect(service.findActiveMember(' in-1234567890 ')).resolves.toEqual({
      id: 'cto', memberId: 'IN-1234567890', name: 'CTO',
    });
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { memberId: 'IN-1234567890', status: 'ACTIVE' },
      select: { id: true, memberId: true, name: true },
    });
  });

  it('rejects an expired transfer request at creation', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'jim' });
    prisma.user.findUnique.mockResolvedValue({ id: 'cto', status: 'ACTIVE' });

    await expect(service.create({
      resourceType: 'farm', resourceId: 'farm-1', destinationUserId: 'cto',
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    }, 'jim', UserRole.FARMER)).rejects.toThrow('Transfer expiry must be in the future.');
    expect(prisma.resourceTransferRequest.create).not.toHaveBeenCalled();
  });

  it('rejects invalid effective and expiry dates before opening a transaction', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'jim' });
    prisma.user.findUnique.mockResolvedValue({ id: 'cto', status: 'ACTIVE' });

    await expect(service.create({
      resourceType: 'farm', resourceId: 'farm-1', destinationUserId: 'cto',
      effectiveAt: 'not-a-date',
    }, 'jim', UserRole.FARMER)).rejects.toThrow('Transfer effective and expiry dates must be valid.');

    await expect(service.create({
      resourceType: 'farm', resourceId: 'farm-1', destinationUserId: 'cto',
      expiresAt: 'not-a-date',
    }, 'jim', UserRole.FARMER)).rejects.toThrow('Transfer effective and expiry dates must be valid.');

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an expiry that is not after the effective time', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'jim' });
    prisma.user.findUnique.mockResolvedValue({ id: 'cto', status: 'ACTIVE' });
    tx.resourceTransferRequest.create.mockResolvedValue({ id: 'request-1' });
    jest.spyOn<any, any>(service, 'nextRequestNumber').mockResolvedValue('TR-20260926-123456');
    const effectiveAt = new Date(Date.now() + 60_000);

    await expect(service.create({
      resourceType: 'farm', resourceId: 'farm-1', destinationUserId: 'cto',
      effectiveAt: effectiveAt.toISOString(),
      expiresAt: new Date(effectiveAt.getTime() + 30_000).toISOString(),
    }, 'jim', UserRole.FARMER)).resolves.toBeDefined();

    tx.resourceTransferRequest.create.mockClear();
    await expect(service.create({
      resourceType: 'farm', resourceId: 'farm-1', destinationUserId: 'cto',
      effectiveAt: effectiveAt.toISOString(),
      expiresAt: effectiveAt.toISOString(),
    }, 'jim', UserRole.FARMER)).rejects.toThrow('Transfer expiry must be after the effective time.');
  });

  it('records completion audit inside the acceptance transaction', async () => {
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farm', resourceId: 'farm-1',
      sourceUserId: 'jim', destinationUserId: 'cto', quantity: null,
      status: 'PENDING', effectiveAt: null, expiresAt: null,
      reason: 'Farm transfer', transactionId: null, evidenceId: 'evidence-1',
    });

    await service.accept('request-1', 'cto');

    expect(relationships.transferOwnerRelationship).toHaveBeenCalledWith(
      tx, 'farm', 'farm-1', 'jim', 'cto', expect.any(Date), 'Farm transfer', undefined,
      undefined, 'evidence-1', 'cto',
    );
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'RESOURCE_TRANSFER_COMPLETED',
      resourceType: 'farm',
      resourceId: 'farm-1',
    }));
    expect(audit.create).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'RESOURCE_TRANSFER_COMPLETED' }));
  });

  it('creates a pending partial farm-asset transfer request', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'jim' });
    prisma.user.findUnique.mockResolvedValue({ id: 'cto', status: 'ACTIVE' });
    tx.resourceTransferRequest.create.mockResolvedValue({ id: 'request-1', quantity: 5 });
    tx.resourceTransferRequest.findUnique.mockResolvedValue({ id: 'request-1', quantity: 5 });
    jest.spyOn<any, any>(service, 'nextRequestNumber').mockResolvedValue('TR-20260926-123456');

    const result = await service.create({
      resourceType: 'farmAsset', resourceId: 'asset-1', destinationUserId: 'cto',
      quantity: 5, unit: 'head', reason: 'Transfer five hens',
    }, 'jim', UserRole.FARMER);

    expect(tx.resourceTransferRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        resourceType: 'farmAsset', resourceId: 'asset-1', sourceUserId: 'jim',
        destinationUserId: 'cto', quantity: 5, unit: 'head', status: 'PENDING',
      }),
    });
    expect(result).toEqual({ id: 'request-1', quantity: 5 });
  });

  it('rejects partial transfer effective dates before source ownership start', async () => {
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farmAsset', resourceId: 'asset-1',
      sourceUserId: 'jim', destinationUserId: 'cto', quantity: 5, unit: 'kg',
      status: 'PENDING', effectiveAt: new Date('2026-09-01T00:00:00.000Z'),
      expiresAt: null, reason: 'Partial transfer', transactionId: null, evidenceId: null,
    });
    tx.farmAsset.findUnique.mockResolvedValue({
      id: 'asset-1', farmId: 'farm-1', type: 'SEED_STOCK', name: 'Seed',
      quantity: 100, unit: 'kg', metadata: {},
    });
    tx.resourceRelationship.findFirst.mockResolvedValue({
      id: 'owner-rel', userId: 'jim', validFrom: new Date('2026-09-10T00:00:00.000Z'),
    });

    await expect(service.accept('request-1', 'cto')).rejects.toThrow(
      'Partial transfer effective date cannot precede source ownership start.',
    );
    expect(tx.farmAsset.create).not.toHaveBeenCalled();
  });

  it('persists transfer evidence with the request and reuses it on completion', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'jim' });
    prisma.user.findUnique.mockResolvedValue({ id: 'cto', status: 'ACTIVE' });
    tx.resourceEvidence.create.mockResolvedValue({ id: 'evidence-1' });
    tx.resourceTransferRequest.create.mockResolvedValue({ id: 'request-1', evidenceId: 'evidence-1' });
    jest.spyOn<any, any>(service, 'nextRequestNumber').mockResolvedValue('TR-20260927-654321');

    await service.create({
      resourceType: 'farm', resourceId: 'farm-1', destinationUserId: 'cto',
      transactionId: 'TX-42', evidenceReferenceType: 'SALE_DEED',
      evidenceReferenceValue: 'SD-42', evidenceDocumentNumber: 'DOC-42',
      evidenceIssuer: 'Registration Office',
    }, 'jim', UserRole.FARMER);

    expect(tx.resourceEvidence.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        evidenceType: 'TRANSACTION',
        referenceType: 'SALE_DEED',
        referenceValue: 'SD-42',
        documentNumber: 'DOC-42',
        issuer: 'Registration Office',
        createdBy: 'jim',
      }),
    });
    expect(tx.resourceTransferRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ evidenceId: 'evidence-1' }),
    });
  });

  it('keeps transfer request creation and audit in one transaction', async () => {
    prisma.resourceRelationship.findFirst.mockResolvedValue({ userId: 'jim' });
    prisma.user.findUnique.mockResolvedValue({ id: 'cto', status: 'ACTIVE' });
    tx.resourceTransferRequest.create.mockResolvedValue({ id: 'request-1' });
    jest.spyOn<any, any>(service, 'nextRequestNumber').mockResolvedValue('TR-20260926-654321');

    await service.create({ resourceType: 'farm', resourceId: 'farm-1', destinationUserId: 'cto' }, 'jim', UserRole.FARMER);

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'RESOURCE_TRANSFER_REQUESTED',
      resourceId: 'farm-1',
    }));
    expect(audit.create).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'RESOURCE_TRANSFER_REQUESTED' }));
  });

  it('atomically rejects a pending request with its audit event', async () => {
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farm', resourceId: 'farm-1', sourceUserId: 'jim', destinationUserId: 'cto', status: 'PENDING',
    });
    tx.resourceTransferRequest.findUnique.mockResolvedValue({ id: 'request-1', status: 'REJECTED' });

    await expect(service.reject('request-1', 'cto')).resolves.toEqual({ id: 'request-1', status: 'REJECTED' });
    expect(tx.resourceTransferRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'request-1', status: 'PENDING' },
      data: expect.objectContaining({ status: 'REJECTED', rejectedBy: 'cto' }),
    });
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({ action: 'RESOURCE_TRANSFER_REJECTED' }));
  });

  it('atomically cancels a pending request with its audit event', async () => {
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farm', resourceId: 'farm-1', sourceUserId: 'jim', destinationUserId: 'cto', status: 'PENDING',
    });
    tx.resourceTransferRequest.findUnique.mockResolvedValue({ id: 'request-1', status: 'CANCELLED' });

    await expect(service.cancel('request-1', 'jim')).resolves.toEqual({ id: 'request-1', status: 'CANCELLED' });
    expect(tx.resourceTransferRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'request-1', status: 'PENDING' },
      data: expect.objectContaining({ status: 'CANCELLED', updatedBy: 'jim' }),
    });
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({ action: 'RESOURCE_TRANSFER_CANCELLED' }));
  });

  it('prevents a transfer from being completed before its effective time', async () => {
    const futureAt = new Date(Date.now() + 60_000);
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farm', resourceId: 'farm-1', sourceUserId: 'jim', destinationUserId: 'cto', quantity: null,
      status: 'PENDING', effectiveAt: futureAt, expiresAt: null, reason: null, transactionId: null,
    });

    await expect(service.accept('request-1', 'cto')).rejects.toThrow(
      'Transfer cannot be completed before its effective time.',
    );
    expect(tx.resourceTransferRequest.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a request when source ownership changed after request creation', async () => {
    const request = {
      id: 'request-1', status: 'PENDING', resourceType: 'farm', resourceId: 'farm-1',
      sourceUserId: 'owner-1', destinationUserId: 'cto', quantity: null, unit: null,
      requestedAt: new Date('2026-09-20T00:00:00.000Z'), effectiveAt: null, expiresAt: null,
      reason: 'Sale', transactionId: null, evidenceId: null,
    };
    prisma.resourceTransferRequest.findUnique.mockResolvedValue(request);
    tx.resourceTransferRequest.updateMany.mockResolvedValue({ count: 1 });
    tx.resourceRelationship.findFirst.mockResolvedValue({
      id: 'relationship-new', userId: 'owner-1',
      validFrom: new Date('2026-09-25T00:00:00.000Z'),
    });

    await expect(service.accept('request-1', 'cto')).rejects.toThrow(
      'Source ownership changed after this transfer request was created.',
    );
    expect(relationships.transferOwnerRelationship).not.toHaveBeenCalled();
  });

  it('prevents an expired request from being claimed during acceptance', async () => {
    const expiredAt = new Date(Date.now() - 60_000);
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farm', resourceId: 'farm-1', sourceUserId: 'jim', destinationUserId: 'cto', quantity: null,
      status: 'PENDING', effectiveAt: null, expiresAt: expiredAt, reason: null, transactionId: null,
    });

    await expect(service.accept('request-1', 'cto')).rejects.toThrow('Transfer request has expired.');
    expect(tx.resourceTransferRequest.updateMany).not.toHaveBeenCalled();
  });

  it('atomically splits and transfers five of ten hens after acceptance', async () => {
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farmAsset', resourceId: 'asset-1',
      sourceUserId: 'jim', destinationUserId: 'cto', quantity: 5, unit: 'head',
      status: 'PENDING', effectiveAt: null, expiresAt: null,
      reason: 'Transfer five hens', transactionId: 'TX-1',
    });
    tx.farmAsset.findUnique.mockResolvedValue({
      id: 'asset-1', farmId: 'farm-1', type: 'LIVESTOCK', name: 'Hens',
      quantity: 10, unit: 'head', metadata: { breed: 'mixed' },
    });
    tx.farmAsset.create.mockResolvedValue({
      id: 'asset-2', farmId: 'farm-1', type: 'LIVESTOCK', quantity: 5, unit: 'head',
    });

    const result = await service.accept('request-1', 'cto');

    expect(tx.farmAsset.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ farmId: 'farm-1', type: 'LIVESTOCK', quantity: 5, unit: 'head' }),
    });
    expect(tx.farmAsset.updateMany).toHaveBeenCalledWith({
      where: { id: 'asset-1', quantity: 10 }, data: { quantity: 5 },
    });
    expect(tx.resourceMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        resourceType: 'farmAsset', resourceId: 'asset-2', movementType: 'SPLIT',
        sourceResourceId: 'asset-1', destinationResourceId: 'asset-2', quantity: 5, unit: 'head',
      }),
    });
    expect(tx.resourceLineage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        sourceResourceId: 'asset-1', targetResourceId: 'asset-2',
        lineageType: 'SPLIT_FROM', quantity: 5,
      }),
    });
    expect(relationships.createOwnerRelationship).toHaveBeenCalledWith(
      tx, 'farmAsset', 'asset-2', 'cto', expect.any(Date),
    );
    expect(result).toEqual({ id: 'request-1', status: 'COMPLETED' });
  });

  it('lists pending transfer requests for privileged administrators', async () => {
    prisma.resourceTransferRequest.findMany.mockResolvedValue([{ id: 'request-1', status: 'PENDING' }])

    await expect(service.listAdministrativePending(UserRole.ADMIN)).resolves.toEqual([
      { id: 'request-1', status: 'PENDING' },
    ])
    expect(prisma.resourceTransferRequest.findMany).toHaveBeenCalledWith({
      where: { status: 'PENDING' },
      orderBy: { requestedAt: 'asc' },
      include: {
        sourceUser: { select: { id: true, memberId: true, name: true } },
        destinationUser: { select: { id: true, memberId: true, name: true } },
      },
    })
  })

  it('blocks administrative pending transfer access for regular members', async () => {
    await expect(service.listAdministrativePending(UserRole.FARMER)).rejects.toThrow(
      'Administrator access is required.',
    )
    expect(prisma.resourceTransferRequest.findMany).not.toHaveBeenCalled()
  })

  it('rejects a partial transfer backdated before the latest source movement', async () => {
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farmAsset', resourceId: 'asset-1',
      sourceUserId: 'jim', destinationUserId: 'cto', quantity: 5, unit: 'kg',
      status: 'PENDING', effectiveAt: new Date('2026-09-20T00:00:00.000Z'),
      expiresAt: null, reason: 'Backdated partial transfer', transactionId: null, evidenceId: null,
    });
    tx.farmAsset.findUnique.mockResolvedValue({
      id: 'asset-1', farmId: 'farm-1', type: 'SEED_STOCK', name: 'Seed',
      quantity: 100, unit: 'kg', metadata: null,
    });
    tx.resourceRelationship.findFirst.mockResolvedValue({
      id: 'owner-rel', userId: 'jim', validFrom: new Date('2026-09-01T00:00:00.000Z'),
    });
    tx.resourceMovement.findFirst.mockResolvedValue({
      id: 'movement-1', effectiveAt: new Date('2026-09-25T00:00:00.000Z'),
    });

    await expect(service.accept('request-1', 'cto')).rejects.toThrow(
      'Partial transfer effective date cannot precede the latest movement.',
    );
    expect(tx.farmAsset.create).not.toHaveBeenCalled();
    expect(relationships.transferOwnerRelationship).not.toHaveBeenCalled();
  });

  it('rejects a partial transfer equal to the full source quantity', async () => {
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farmAsset', resourceId: 'asset-1',
      sourceUserId: 'jim', destinationUserId: 'cto', quantity: 10, unit: 'head',
      status: 'PENDING', effectiveAt: null, expiresAt: null,
    });
    tx.farmAsset.findUnique.mockResolvedValue({
      id: 'asset-1', farmId: 'farm-1', type: 'LIVESTOCK', quantity: 10, unit: 'head', metadata: null,
    });

    await expect(service.accept('request-1', 'cto')).rejects.toThrow(BadRequestException);
    expect(tx.farmAsset.create).not.toHaveBeenCalled();
    expect(relationships.transferOwnerRelationship).not.toHaveBeenCalled();
  });
  it('requires a meaningful reason before administrator transfer approval', async () => {
    await expect(service.approve('request-1', 'admin-1', UserRole.ADMIN, 'short'))
      .rejects.toThrow('A meaningful transfer approval reason (8-500 characters) is required.');
    expect(prisma.resourceTransferRequest.findUnique).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('keeps administrator approval as a separate APPROVED state until destination acceptance', async () => {
    prisma.resourceTransferRequest.findUnique.mockResolvedValue({
      id: 'request-1', resourceType: 'farm', resourceId: 'farm-1',
      sourceUserId: 'jim', destinationUserId: 'cto', status: 'PENDING',
      effectiveAt: null, expiresAt: null, reason: 'Approved transfer',
    });
    tx.resourceTransferRequest.findUnique.mockResolvedValue({ id: 'request-1', status: 'APPROVED' });

    const result = await service.approve('request-1', 'admin-1', UserRole.ADMIN, 'Verified transfer');

    expect(tx.resourceTransferRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'request-1', status: 'PENDING' },
      data: expect.objectContaining({
        status: 'APPROVED', approvedBy: 'admin-1', approvalReason: 'Verified transfer', updatedBy: 'admin-1',
      }),
    });
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      actorId: 'admin-1', action: 'RESOURCE_TRANSFER_APPROVED', resourceType: 'farm', resourceId: 'farm-1',
    }));
    expect(result).toEqual({ id: 'request-1', status: 'APPROVED' });
    expect(relationships.transferOwnerRelationship).not.toHaveBeenCalled();
  });

});
