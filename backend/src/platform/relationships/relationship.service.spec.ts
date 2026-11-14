import { ResourceRelationshipService } from './relationship.service';

describe('ResourceRelationshipService', () => {
  const create = jest.fn();
  const updateMany = jest.fn();
  const findMany = jest.fn();
  const findFirst = jest.fn();
  const update = jest.fn();
  const evidenceCreate = jest.fn();
  const movementFindFirst = jest.fn();
  const movementCreate = jest.fn();

  const prisma = {
    resourceRelationship: {
      findMany,
    },
  } as any;

  const tx = {
    resourceRelationship: {
      create,
      updateMany,
      findFirst,
      update,
    },
    resourceEvidence: {
      create: evidenceCreate,
    },
    resourceMovement: {
      findFirst: movementFindFirst,
      create: movementCreate,
    },
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates an active owner relationship with the 1000-year default horizon', async () => {
    const effectiveAt = new Date('2026-09-26T00:00:00Z');
    create.mockResolvedValue({ id: 'relationship-1' });

    const service = new ResourceRelationshipService(prisma);
    await service.createOwnerRelationship(
      tx,
      'farm',
      'farm-1',
      'user-1',
      effectiveAt,
    );

    expect(create).toHaveBeenCalledWith({
      data: {
        resourceType: 'farm',
        resourceId: 'farm-1',
        userId: 'user-1',
        relationshipType: 'OWNER',
        status: 'ACTIVE',
        validFrom: effectiveAt,
        validUntil: new Date('3026-09-26T00:00:00.000Z'),
        createdBy: 'user-1',
        updatedBy: 'user-1',
      },
    });
  });

  it('rejects creation when an active owner relationship already exists', async () => {
    const effectiveAt = new Date('2026-09-26T00:00:00Z');
    findFirst.mockResolvedValueOnce({
      id: 'relationship-existing',
      userId: 'user-existing',
      validFrom: new Date('2026-01-01T00:00:00Z'),
    });

    const service = new ResourceRelationshipService(prisma);

    await expect(
      service.createOwnerRelationship(tx, 'farmAsset', 'asset-1', 'user-1', effectiveAt),
    ).rejects.toThrow('An active owner relationship already exists for this resource.');
    expect(create).not.toHaveBeenCalled();
  });

  it('terminates every open relationship when a resource lifecycle closes', async () => {
    const endedAt = new Date('2026-09-26T12:00:00Z');
    updateMany.mockResolvedValue({ count: 1 });

    const service = new ResourceRelationshipService(prisma);
    await service.terminateResourceRelationships(
      tx,
      'farm',
      'farm-1',
      endedAt,
      'Farm deleted',
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        resourceType: 'farm',
        resourceId: 'farm-1',
        endedAt: null,
      },
      data: {
        status: 'TERMINATED',
        endedAt,
        validUntil: endedAt,
        endedReason: 'Farm deleted',
      },
    });
  });

  it('returns complete relationship history in effective order as domain facts', async () => {
    findMany.mockResolvedValue([
      {
        resourceType: 'crop',
        resourceId: 'crop-1',
        userId: 'user-1',
        relationshipType: 'OWNER',
        status: 'TERMINATED',
        validFrom: new Date('2026-01-01T00:00:00Z'),
        validUntil: new Date('2026-06-01T00:00:00Z'),
        endedAt: new Date('2026-06-01T00:00:00Z'),
        endedReason: 'Crop archived',
        createdBy: 'user-1',
        updatedBy: 'user-1',
      },
    ]);

    const service = new ResourceRelationshipService(prisma);
    const history = await service.listResourceRelationshipHistory(
      'crop',
      'crop-1',
    );

    expect(findMany).toHaveBeenCalledWith({
      where: {
        resourceType: 'crop',
        resourceId: 'crop-1',
      },
      orderBy: [{ validFrom: 'asc' }, { id: 'asc' }],
    });
    expect(history).toEqual([
      {
        resourceType: 'crop',
        resourceId: 'crop-1',
        userId: 'user-1',
        relationshipType: 'OWNER',
        status: 'TERMINATED',
        validFrom: new Date('2026-01-01T00:00:00Z'),
        validUntil: new Date('2026-06-01T00:00:00Z'),
        endedAt: new Date('2026-06-01T00:00:00Z'),
        endedReason: 'Crop archived',
        createdBy: 'user-1',
        updatedBy: 'user-1',
      },
    ]);
  });

  it('records the acting administrator as provenance for an owner transfer', async () => {
    const effectiveAt = new Date('2026-09-27T00:00:00Z');
    findFirst
      .mockResolvedValueOnce({ id: 'relationship-old', userId: 'source-owner', validFrom: new Date('2026-01-01T00:00:00Z') })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'relationship-old', userId: 'source-owner' });
    evidenceCreate.mockResolvedValue({ id: 'evidence-1' });
    create.mockResolvedValue({ id: 'relationship-new', userId: 'destination-owner' });
    movementFindFirst.mockResolvedValue(null);
    movementCreate.mockResolvedValue({ id: 'movement-1' });
    updateMany.mockResolvedValue({ count: 1 });

    const service = new ResourceRelationshipService(prisma);
    await service.transferOwnerRelationship(
      tx, 'farm', 'farm-1', 'source-owner', 'destination-owner', effectiveAt,
      'Approved transfer', 'TX-1', { referenceType: 'SALE_DEED', referenceValue: 'SD-1' },
      undefined, 'admin-1',
    );

    expect(evidenceCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ createdBy: 'admin-1', updatedBy: 'admin-1' }),
    }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ createdBy: 'admin-1', updatedBy: 'admin-1' }),
    }));
    expect(movementCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ createdBy: 'admin-1', updatedBy: 'admin-1' }),
    }));
  });

  it('rejects a transfer that is backdated before the active ownership start', async () => {
    const effectiveAt = new Date('2026-09-25T00:00:00Z');
    findFirst.mockResolvedValueOnce({
      id: 'relationship-1',
      userId: 'user-old',
      validFrom: new Date('2026-09-26T00:00:00Z'),
    });

    const service = new ResourceRelationshipService(prisma);

    await expect(
      service.transferOwnerRelationship(
        tx,
        'farm',
        'farm-1',
        'user-old',
        'user-new',
        effectiveAt,
        'Backdated transfer',
        undefined,
      ),
    ).rejects.toThrow('Transfer effective date cannot precede the active ownership start date.');
  });

  it('rejects a transfer before the latest recorded movement', async () => {
    const effectiveAt = new Date('2026-09-27T00:00:00Z');
    findFirst
      .mockResolvedValueOnce({
        id: 'relationship-1',
        userId: 'user-old',
        validFrom: new Date('2026-09-26T00:00:00Z'),
      })
      .mockResolvedValueOnce(null);
    movementFindFirst.mockResolvedValueOnce({
      id: 'movement-1',
      effectiveAt: new Date('2026-09-28T00:00:00Z'),
    });

    const service = new ResourceRelationshipService(prisma);

    await expect(service.transferOwnerRelationship(
      tx, 'farm', 'farm-1', 'user-old', 'user-new', effectiveAt,
      'Out-of-order transfer', undefined,
    )).rejects.toThrow('Transfer effective date cannot precede the latest movement.');
    expect(update).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects a transfer when the destination already owns the resource', async () => {
    const effectiveAt = new Date('2026-09-27T00:00:00Z');
    findFirst
      .mockResolvedValueOnce({
        id: 'relationship-1',
        userId: 'user-old',
        validFrom: new Date('2026-09-26T00:00:00Z'),
      })
      .mockResolvedValueOnce({
        id: 'relationship-2',
        userId: 'user-new',
        validFrom: new Date('2026-09-26T00:00:00Z'),
      });

    const service = new ResourceRelationshipService(prisma);

    await expect(
      service.transferOwnerRelationship(
        tx,
        'farm',
        'farm-1',
        'user-old',
        'user-new',
        effectiveAt,
        'Duplicate owner transfer',
        undefined,
      ),
    ).rejects.toThrow('Destination user is already the active owner.');
  });

  it('rejects a custodian change before the active custody start', async () => {
    const effectiveAt = new Date('2026-09-26T00:00:00Z');
    findFirst.mockReset();
    findFirst.mockResolvedValue({
      id: 'custody-1',
      userId: 'user-old',
      validFrom: new Date('2026-09-27T00:00:00Z'),
    });

    const service = new ResourceRelationshipService(prisma);

    await expect(service.assignCustodian(
      tx, 'farmAsset', 'asset-1', 'user-new', effectiveAt, 'actor-1', undefined, undefined,
    )).rejects.toThrow('Custody change cannot precede custody start.');
    expect(update).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects a lease replacement before the active lease start', async () => {
    const effectiveAt = new Date('2026-09-26T00:00:00Z');
    findFirst.mockResolvedValue({
      id: 'lease-1',
      userId: 'user-old',
      validFrom: new Date('2026-09-27T00:00:00Z'),
    });

    const service = new ResourceRelationshipService(prisma);

    await expect(service.assignLessee(
      tx, 'farmAsset', 'asset-1', 'user-new', effectiveAt,
      new Date('2026-10-01T00:00:00Z'), 'actor-1', undefined, undefined,
    )).rejects.toThrow('Lease replacement cannot precede lease start.');
    expect(update).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('changes custodian atomically and records custody movement', async () => {
    const effectiveAt = new Date('2026-09-27T00:00:00Z');
    findFirst.mockResolvedValue({ id: 'custody-1', userId: 'user-old' });
    evidenceCreate.mockResolvedValue({ id: 'evidence-1' });
    create.mockResolvedValue({ id: 'custody-2', userId: 'user-new' });
    movementFindFirst.mockResolvedValue({ id: 'movement-previous' });
    movementCreate.mockResolvedValue({ id: 'movement-1' });

    const service = new ResourceRelationshipService(prisma);
    const result = await service.assignCustodian(
      tx,
      'farmAsset',
      'asset-1',
      'user-new',
      effectiveAt,
      'actor-1',
      'Reassigned equipment',
      'TX-1',
      {
        referenceType: 'DOCUMENT',
        referenceValue: 'DOC-1',
      },
    );

    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'custody-1' },
      data: expect.objectContaining({
        status: 'TERMINATED',
        endedAt: effectiveAt,
        evidenceId: 'evidence-1',
      }),
    }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        resourceType: 'farmAsset',
        resourceId: 'asset-1',
        userId: 'user-new',
        relationshipType: 'CUSTODIAN',
        status: 'ACTIVE',
        validFrom: effectiveAt,
        evidenceId: 'evidence-1',
      }),
    }));
    expect(movementCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        movementType: 'CUSTODY_CHANGE',
        sourceUserId: 'user-old',
        destinationUserId: 'user-new',
        sourceRelationshipId: 'custody-1',
        destinationRelationshipId: 'custody-2',
        previousMovementId: 'movement-previous',
        evidenceId: 'evidence-1',
      }),
    }));
    expect(result.destinationRelationship.id).toBe('custody-2');
  });
});
