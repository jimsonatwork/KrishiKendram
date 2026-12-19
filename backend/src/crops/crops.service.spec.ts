import { BadRequestException } from '@nestjs/common';
import { CropStatus, UserRole } from '@prisma/client';

import { AuthorizationAction } from '../platform/authorization/authorization.types';

import { CropsService } from './crops.service';

describe('CropsService', () => {
  let service: CropsService;

  const prisma = {
    farm: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    crop: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    resourceRelationship: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  } as any;

  const authorization = {
    assertCan: jest.fn(),
  } as any;

  const registry = {
    validateResourceField: jest.fn(),
  } as any;

  const audit = { createInTransaction: jest.fn() } as any;

  const relationships = {
    createOwnerRelationship: jest.fn(),
    terminateResourceRelationships: jest.fn(),
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.farm.findFirst.mockResolvedValue({ id: 'farm-1' });
    prisma.$transaction.mockImplementation(
      async (callback: (tx: any) => Promise<unknown>) =>
        callback({
        farm: prisma.farm,
        crop: prisma.crop,
        auditEvent: { create: audit.createInTransaction },
      }),
    );

    service = new CropsService(
      prisma,
      authorization,
      registry,
      relationships,
      audit,
    );
  });

  it('does not create a crop if the parent farm is archived before the write transaction', async () => {
    prisma.farm.findUnique.mockResolvedValue({ id: 'farm-1', ownerId: 'user-1', deletedAt: null });
    prisma.farm.findFirst.mockResolvedValueOnce(null);
    registry.validateResourceField.mockImplementation(
      (_resource: string, _field: string, value: unknown) => ({ valid: true, value, errors: [] }),
    );

    await expect(service.create('user-1', UserRole.FARMER, {
      farmId: 'farm-1', name: 'Paddy',
    } as any)).rejects.toThrow('Farm not found');

    expect(prisma.farm.findFirst).toHaveBeenCalledWith({
      where: { id: 'farm-1', deletedAt: null },
      select: { id: true },
    });
    expect(prisma.crop.create).not.toHaveBeenCalled();
    expect(relationships.createOwnerRelationship).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('does not append an Intake crop when the parent farm is archived inside the supplied transaction', async () => {
    prisma.farm.findUnique.mockResolvedValue({ id: 'farm-1', ownerId: 'user-1', deletedAt: null });
    registry.validateResourceField.mockImplementation(
      (_resource: string, _field: string, value: unknown) => ({ valid: true, value, errors: [] }),
    );
    const tx = {
      farm: { findFirst: jest.fn().mockResolvedValue(null) },
      crop: { findFirst: jest.fn(), create: jest.fn() },
    } as any;

    await expect(service.createFromIntakeInTransaction(
      tx, 'farm-1', { name: 'Paddy' }, 'user-1', UserRole.FARMER,
    )).rejects.toThrow('Farm not found or archived');

    expect(tx.farm.findFirst).toHaveBeenCalledWith({
      where: { id: 'farm-1', deletedAt: null },
      select: { id: true },
    });
    expect(tx.crop.create).not.toHaveBeenCalled();
    expect(relationships.createOwnerRelationship).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('validates every writable Crop field through the central Registry', async () => {
    prisma.farm.findUnique.mockResolvedValue({ id: 'farm-1', ownerId: 'user-1' });
    prisma.crop.create.mockResolvedValue({ id: 'crop-1' });
    registry.validateResourceField.mockImplementation((_resource: string, field: string, value: unknown) => ({
      valid: true,
      value: typeof value === 'string' ? value.trim() : value,
      errors: [],
    }));

    const sowingDate = new Date('2026-06-01T00:00:00.000Z');
    const harvestDate = new Date('2026-10-01T00:00:00.000Z');
    await service.create('user-1', UserRole.FARMER, {
      farmId: 'farm-1',
      name: ' Paddy ',
      variety: ' IR64 ',
      season: 'KHARIF' as any,
      sowingDate: sowingDate.toISOString(),
      harvestDate: harvestDate.toISOString(),
      area: 2.5,
      unit: ' acres ',
      notes: ' first field ',
    });

    for (const [field, value] of [
      ['name', ' Paddy '],
      ['variety', ' IR64 '],
      ['season', 'KHARIF'],
      ['sowingDate', sowingDate],
      ['harvestDate', harvestDate],
      ['area', 2.5],
      ['unit', ' acres '],
      ['notes', ' first field '],
    ] as const) {
      expect(registry.validateResourceField).toHaveBeenCalledWith('crop', field, value);
    }

    expect(prisma.crop.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Paddy',
        variety: 'IR64',
        sowingDate,
        harvestDate,
        area: 2.5,
        unit: 'acres',
        notes: 'first field',
      }),
    });
  });

  it('rejects a harvest date before sowing during Crop creation', async () => {
    prisma.farm.findUnique.mockResolvedValue({ id: 'farm-1', ownerId: 'user-1' });
    registry.validateResourceField.mockImplementation((_resource: string, _field: string, value: unknown) => ({
      valid: true, value, errors: [],
    }));

    await expect(service.create('user-1', UserRole.FARMER, {
      farmId: 'farm-1',
      name: 'Paddy',
      season: 'KHARIF' as any,
      sowingDate: '2026-07-01T00:00:00.000Z',
      harvestDate: '2026-06-01T00:00:00.000Z',
    })).rejects.toThrow('Crop harvest date cannot be before its sowing date.');

    expect(prisma.crop.create).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('uses the central Registry value when creating a crop', async () => {
    const farm = {
      id: 'farm-1',
      ownerId: 'user-1',
    };

    const createdCrop = {
      id: 'crop-1',
      farmId: 'farm-1',
      name: 'Rice',
      createdAt: new Date('2026-09-26T08:00:00.000Z'),
    };

    prisma.farm.findUnique.mockResolvedValue(farm);
    prisma.crop.create.mockResolvedValue(createdCrop);

    registry.validateResourceField.mockReturnValue({
      valid: true,
      value: 'Rice',
      errors: [],
    });

    const result = await service.create(
      'user-1',
      UserRole.FARMER,
      {
        farmId: 'farm-1',
        name: '  Rice  ',
        season: 'KHARIF' as any,
      },
    );

    expect(
      registry.validateResourceField,
    ).toHaveBeenCalledWith(
      'crop',
      'name',
      '  Rice  ',
    );

    expect(prisma.crop.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        farmId: 'farm-1',
        name: 'Rice',
      }),
    });

    expect(result).toEqual(createdCrop);
    expect(relationships.createOwnerRelationship).toHaveBeenCalledWith(
      expect.anything(),
      'crop',
      'crop-1',
      'user-1',
      expect.any(Date),
    );
    expect(audit.createInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actorId: 'user-1',
        action: 'CREATE',
        resourceType: 'crop',
        resourceId: 'crop-1',
      }),
    );
  });

  it('creates a crop through the canonical Intake mutation boundary', async () => {
    const farm = {
      id: 'farm-1',
      ownerId: 'user-1',
    };

    const createdCrop = {
      id: 'crop-1',
      farmId: 'farm-1',
      name: 'Rice',
      season: 'UNKNOWN',
      status: 'SOWN',
    };

    prisma.farm.findUnique.mockResolvedValue(farm);
    prisma.crop.findFirst.mockResolvedValue(null);
    prisma.crop.create.mockResolvedValue(createdCrop);

    registry.validateResourceField.mockImplementation((_resource: string, field: string, value: unknown) => ({
      valid: true,
      value: field === 'name' ? 'Rice' : value,
      errors: [],
    }));

    const sowingDate = new Date('2026-09-18T10:30:00.000Z');

    const result = await service.createFromIntake(
      'farm-1',
      {
        name: '  Rice  ',
        sowingDate,
        area: 2,
        unit: 'acres',
      },
      'user-1',
      UserRole.FARMER,
    );

    expect(
      registry.validateResourceField,
    ).toHaveBeenCalledWith(
      'crop',
      'name',
      '  Rice  ',
    );

    expect(prisma.crop.findFirst).toHaveBeenCalledWith({
      where: {
        farmId: 'farm-1',
        deletedAt: null,
        name: {
          equals: 'Rice',
          mode: 'insensitive',
        },
        sowingDate: {
          gte: expect.any(Date),
          lt: expect.any(Date),
        },
      },
    });

    expect(prisma.crop.create).toHaveBeenCalledWith({
      data: {
        farmId: 'farm-1',
        name: 'Rice',
        variety: undefined,
        season: expect.anything(),
        status: expect.anything(),
        sowingDate,
        harvestDate: undefined,
        area: 2,
        unit: 'acres',
        notes: undefined,
      },
    });

    expect(result).toEqual(createdCrop);
  });

  it('rejects an Intake crop when the central Registry rejects its name', async () => {
    const farm = {
      id: 'farm-1',
      ownerId: 'user-1',
    };

    prisma.farm.findUnique.mockResolvedValue(farm);

    registry.validateResourceField.mockReturnValue({
      valid: false,
      value: '',
      errors: [
        'Field must be at least 1 characters long.',
      ],
    });

    await expect(
      service.createFromIntake(
        'farm-1',
        {
          name: '   ',
        },
        'user-1',
        UserRole.FARMER,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.crop.findFirst).not.toHaveBeenCalled();
    expect(prisma.crop.create).not.toHaveBeenCalled();
  });

  it('returns the existing same-day Intake crop without creating a duplicate', async () => {
    const farm = {
      id: 'farm-1',
      ownerId: 'user-1',
    };

    const existingCrop = {
      id: 'crop-existing',
      farmId: 'farm-1',
      name: 'Rice',
      sowingDate: new Date('2026-09-18T08:00:00.000Z'),
    };

    prisma.farm.findUnique.mockResolvedValue(farm);
    prisma.crop.findFirst.mockResolvedValue(existingCrop);

    registry.validateResourceField.mockImplementation((_resource: string, field: string, value: unknown) => ({
      valid: true,
      value: field === 'name' ? 'Rice' : value,
      errors: [],
    }));

    const sowingDate = new Date('2026-09-18T10:30:00.000Z');

    const result = await service.createFromIntake(
      'farm-1',
      {
        name: 'Rice',
        sowingDate,
      },
      'user-1',
      UserRole.FARMER,
    );

    expect(prisma.crop.findFirst).toHaveBeenCalled();

    expect(prisma.crop.create).not.toHaveBeenCalled();

    expect(result).toEqual(existingCrop);
  });

  it('authorizes Intake crop creation before Registry validation and mutation', async () => {
    const farm = {
      id: 'farm-1',
      ownerId: 'user-1',
    };

    prisma.farm.findUnique.mockResolvedValue(farm);

    registry.validateResourceField.mockImplementation((_resource: string, field: string, value: unknown) => ({
      valid: true,
      value: field === 'name' ? 'Rice' : value,
      errors: [],
    }));

    prisma.crop.findFirst.mockResolvedValue(null);
    prisma.crop.create.mockResolvedValue({
      id: 'crop-1',
      name: 'Rice',
    });

    await service.createFromIntake(
      'farm-1',
      {
        name: 'Rice',
      },
      'user-1',
      UserRole.FARMER,
    );

    const authorizationOrder =
      authorization.assertCan.mock.invocationCallOrder[0];

    const registryOrder =
      registry.validateResourceField.mock.invocationCallOrder[0];

    const createOrder =
      prisma.crop.create.mock.invocationCallOrder[0];

    expect(authorizationOrder).toBeLessThan(registryOrder);
    expect(authorizationOrder).toBeLessThan(createOrder);

    expect(
      authorization.assertCan,
    ).toHaveBeenCalledWith({
      user: {
        userId: 'user-1',
        role: UserRole.FARMER,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.CREATE,
      farmId: 'farm-1',
      ownerId: 'user-1',
    });
  });

  it('uses the central Registry value when updating a crop name', async () => {
    const crop = {
      id: 'crop-1',
      farmId: 'farm-1',
      farm: {
        id: 'farm-1',
        ownerId: 'user-1',
      },
      deletedAt: null,
    };

    const updatedCrop = {
      ...crop,
      name: 'Rice',
    };

    prisma.crop.findFirst.mockResolvedValue(crop);
    prisma.crop.update.mockResolvedValue(updatedCrop);

    registry.validateResourceField.mockReturnValue({
      valid: true,
      value: 'Rice',
      errors: [],
    });

    const result = await service.update(
      'user-1',
      UserRole.FARMER,
      'crop-1',
      {
        name: '  Rice  ',
      },
    );

    expect(
      registry.validateResourceField,
    ).toHaveBeenCalledWith(
      'crop',
      'name',
      '  Rice  ',
    );

    expect(prisma.crop.update).toHaveBeenCalledWith({
      where: {
        id: 'crop-1',
      },
      data: expect.objectContaining({
        name: 'Rice',
      }),
    });

    expect(result).toEqual(updatedCrop);
    expect(audit.createInTransaction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'UPDATE', resourceType: 'crop', resourceId: 'crop-1' }));
  });

  it('rejects a crop name when the central Registry rejects it', async () => {
    const farm = {
      id: 'farm-1',
      ownerId: 'user-1',
    };

    prisma.farm.findUnique.mockResolvedValue(farm);

    registry.validateResourceField.mockReturnValue({
      valid: false,
      value: '',
      errors: [
        'Field must be at least 1 characters long.',
      ],
    });

    await expect(
      service.create(
        'user-1',
        UserRole.FARMER,
        {
          farmId: 'farm-1',
          name: '   ',
          season: 'KHARIF' as any,
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.crop.create).not.toHaveBeenCalled();
  });

  it('validates crop variety through the central Registry when updating it', async () => {
    const crop = {
      id: 'crop-1',
      farmId: 'farm-1',
      farm: {
        id: 'farm-1',
        ownerId: 'user-1',
      },
      deletedAt: null,
    };

    prisma.crop.findFirst.mockResolvedValue(crop);
    prisma.crop.update.mockResolvedValue({
      ...crop,
      variety: 'IR64',
    });
    registry.validateResourceField.mockReturnValue({ valid: true, value: 'IR64', errors: [] });

    await service.update(
      'user-1',
      UserRole.FARMER,
      'crop-1',
      {
        variety: 'IR64',
      },
    );

    expect(registry.validateResourceField).toHaveBeenCalledWith('crop', 'variety', 'IR64');

    expect(prisma.crop.update).toHaveBeenCalledWith({
      where: {
        id: 'crop-1',
      },
      data: expect.objectContaining({
        variety: 'IR64',
      }),
    });
  });


  it('authorizes findOne before loading the protected crop payload', async () => {
    const cropContext = {
      id: 'crop-1',
      farmId: 'farm-1',
      farm: {
        id: 'farm-1',
        ownerId: 'user-1',
      },
    };

    const fullCrop = {
      ...cropContext,
      name: 'Rice',
      deletedAt: null,
    };

    prisma.crop.findFirst
      .mockResolvedValueOnce(cropContext)
      .mockResolvedValueOnce(fullCrop);

    const result = await service.findOne(
      'user-1',
      UserRole.FARMER,
      'crop-1',
    );

    expect(prisma.crop.findFirst).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'crop-1',
        deletedAt: null,
      },
      select: {
        id: true,
        farmId: true,
        farm: {
          select: {
            id: true,
            ownerId: true,
          },
        },
      },
    });

    expect(authorization.assertCan).toHaveBeenCalledWith({
      user: {
        userId: 'user-1',
        role: UserRole.FARMER,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.READ,
      resourceId: 'crop-1',
      farmId: 'farm-1',
      ownerId: 'user-1',
    });

    expect(prisma.crop.findFirst).toHaveBeenNthCalledWith(2, {
      where: {
        id: 'crop-1',
        deletedAt: null,
      },
      include: {
        farm: true,
      },
    });

    expect(
      authorization.assertCan.mock.invocationCallOrder[0],
    ).toBeLessThan(
      prisma.crop.findFirst.mock.invocationCallOrder[1],
    );

    expect(result).toEqual(fullCrop);
  });

  it('does not load the protected crop payload when findOne authorization is denied', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1',
      farmId: 'farm-1',
      farm: {
        id: 'farm-1',
        ownerId: 'owner-1',
      },
    });

    authorization.assertCan.mockRejectedValueOnce(
      new Error('Access denied'),
    );

    await expect(
      service.findOne(
        'user-2',
        UserRole.FARMER,
        'crop-1',
      ),
    ).rejects.toThrow('Access denied');

    expect(prisma.crop.findFirst).toHaveBeenCalledTimes(1);
  });

  it('rejects attempts to move a crop to another farm through ordinary update', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1', farmId: 'farm-1', status: CropStatus.SOWN,
      farm: { id: 'farm-1', ownerId: 'user-1', deletedAt: null },
    });

    await expect(service.update('user-1', UserRole.FARMER, 'crop-1', {
      farmId: 'farm-2',
    } as any)).rejects.toThrow('A Crop cannot be moved to another farm through update.');

    expect(authorization.assertCan).toHaveBeenCalledWith(expect.objectContaining({
      action: AuthorizationAction.UPDATE, resourceId: 'crop-1', farmId: 'farm-1',
    }));
    expect(prisma.crop.update).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('authorizes update before Registry validation and mutation', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1',
      farmId: 'farm-1',
      farm: {
        id: 'farm-1',
        ownerId: 'user-1',
      },
    });

    prisma.crop.update.mockResolvedValueOnce({
      id: 'crop-1',
      name: 'Rice',
    });

    registry.validateResourceField.mockReturnValue({
      valid: true,
      value: 'Rice',
      errors: [],
    });

    await service.update(
      'user-1',
      UserRole.FARMER,
      'crop-1',
      {
        name: '  Rice  ',
      },
    );

    const authorizationOrder =
      authorization.assertCan.mock.invocationCallOrder[0];

    const registryOrder =
      registry.validateResourceField.mock.invocationCallOrder[0];

    const updateOrder =
      prisma.crop.update.mock.invocationCallOrder[0];

    expect(authorizationOrder).toBeLessThan(registryOrder);
    expect(authorizationOrder).toBeLessThan(updateOrder);

    expect(prisma.crop.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'crop-1',
        deletedAt: null,
      },
      select: {
        id: true,
        farmId: true,
        status: true,
        sowingDate: true,
        harvestDate: true,
        farm: {
          select: {
            id: true,
            ownerId: true,
            deletedAt: true,
          },
        },
      },
    });
  });

  it('does not update a crop if the parent farm is archived before the update transaction', async () => {
    prisma.crop.findFirst.mockResolvedValue({
      id: 'crop-1', farmId: 'farm-1', deletedAt: null,
      farm: { id: 'farm-1', ownerId: 'user-1', deletedAt: null },
    });
    prisma.farm.findFirst.mockResolvedValueOnce(null);

    await expect(service.update('user-1', UserRole.FARMER, 'crop-1', {
      notes: 'update racing with archive',
    } as any)).rejects.toThrow('Farm not found or archived');

    expect(prisma.crop.update).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('does not validate or mutate when crop update authorization is denied', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1',
      farmId: 'farm-1',
      farm: {
        id: 'farm-1',
        ownerId: 'owner-1',
      },
    });

    authorization.assertCan.mockRejectedValueOnce(
      new Error('Access denied'),
    );

    await expect(
      service.update(
        'user-2',
        UserRole.FARMER,
        'crop-1',
        {
          name: 'Rice',
        },
      ),
    ).rejects.toThrow('Access denied');

    expect(
      registry.validateResourceField,
    ).not.toHaveBeenCalled();

    expect(prisma.crop.update).not.toHaveBeenCalled();
  });

  it('authorizes archive before the crop mutation', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1',
      farmId: 'farm-1',
      farm: {
        id: 'farm-1',
        ownerId: 'user-1',
      },
    });

    prisma.crop.update.mockResolvedValueOnce({
      id: 'crop-1',
      deletedAt: new Date(),
    });

    await service.archive(
      'user-1',
      UserRole.FARMER,
      'crop-1',
    );

    expect(authorization.assertCan).toHaveBeenCalledWith({
      user: {
        userId: 'user-1',
        role: UserRole.FARMER,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.DELETE,
      resourceId: 'crop-1',
      farmId: 'farm-1',
      ownerId: 'user-1',
    });

    expect(prisma.crop.update).toHaveBeenCalledWith({
      where: {
        id: 'crop-1',
      },
      data: {
        deletedAt: expect.any(Date),
      },
    });

    expect(
      relationships.terminateResourceRelationships,
    ).toHaveBeenCalledWith(
      expect.anything(),
      'crop',
      'crop-1',
      expect.any(Date),
      'Crop archived',
    );

    expect(
      authorization.assertCan.mock.invocationCallOrder[0],
    ).toBeLessThan(
      relationships.terminateResourceRelationships.mock.invocationCallOrder[0],
    );

    expect(
      relationships.terminateResourceRelationships.mock.invocationCallOrder[0],
    ).toBeLessThan(
      prisma.crop.update.mock.invocationCallOrder[0],
    );
  });

  it('does not restore a crop when its parent farm is archived', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1', farmId: 'farm-1',
      farm: { id: 'farm-1', ownerId: 'user-1', deletedAt: new Date('2026-10-18T00:00:00Z') },
    });

    await expect(service.restore('user-1', UserRole.FARMER, 'crop-1'))
      .rejects.toThrow('Archived crop not found');

    expect(authorization.assertCan).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('restores a crop to its last temporal owner after archive', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1',
      farmId: 'farm-1',
      farm: { id: 'farm-1', ownerId: 'legacy-owner' },
    });
    prisma.resourceRelationship.findFirst.mockResolvedValueOnce({
      userId: 'temporal-owner',
    });
    prisma.crop.update.mockResolvedValueOnce({ id: 'crop-1', farmId: 'farm-1' });

    await service.restore('restorer', UserRole.FARMER, 'crop-1');

    expect(authorization.assertCan).toHaveBeenCalledWith({
      user: { userId: 'restorer', role: UserRole.FARMER },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.RESTORE,
      resourceId: 'crop-1',
      farmId: 'farm-1',
      ownerId: 'temporal-owner',
    });
    expect(relationships.createOwnerRelationship).toHaveBeenCalledWith(
      expect.anything(),
      'crop',
      'crop-1',
      'temporal-owner',
      expect.any(Date),
    );
  });

  it('does not archive when crop authorization is denied', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1',
      farmId: 'farm-1',
      farm: {
        id: 'farm-1',
        ownerId: 'owner-1',
      },
    });

    authorization.assertCan.mockRejectedValueOnce(
      new Error('Access denied'),
    );

    await expect(
      service.archive(
        'user-2',
        UserRole.FARMER,
        'crop-1',
      ),
    ).rejects.toThrow('Access denied');

    expect(prisma.crop.update).not.toHaveBeenCalled();
  });

  it('validates and audits forward crop lifecycle transitions', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1',
      farmId: 'farm-1',
      status: CropStatus.PLANNED,
      farm: { id: 'farm-1', ownerId: 'user-1', deletedAt: null },
    });
    prisma.crop.update.mockResolvedValueOnce({ id: 'crop-1', status: CropStatus.SOWN });
    registry.validateResourceField.mockReturnValue({
      valid: true,
      value: CropStatus.SOWN,
      errors: [],
    });

    await service.update('user-1', UserRole.FARMER, 'crop-1', {
      status: CropStatus.SOWN,
    });

    expect(registry.validateResourceField).toHaveBeenCalledWith(
      'crop', 'status', CropStatus.SOWN,
    );
    expect(prisma.crop.update).toHaveBeenCalledWith({
      where: { id: 'crop-1' },
      data: expect.objectContaining({ status: CropStatus.SOWN }),
    });
    expect(audit.createInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        description: 'Crop lifecycle advanced from PLANNED to SOWN',
        metadata: expect.objectContaining({
          statusTransition: { from: CropStatus.PLANNED, to: CropStatus.SOWN },
        }),
      }),
    );
  });

  it('rejects backward crop lifecycle transitions before mutation', async () => {
    prisma.crop.findFirst.mockResolvedValueOnce({
      id: 'crop-1',
      farmId: 'farm-1',
      status: CropStatus.FLOWERING,
      farm: { id: 'farm-1', ownerId: 'user-1', deletedAt: null },
    });
    registry.validateResourceField.mockReturnValue({
      valid: true,
      value: CropStatus.GROWING,
      errors: [],
    });

    await expect(service.update('user-1', UserRole.FARMER, 'crop-1', {
      status: CropStatus.GROWING,
    })).rejects.toThrow('Crop status cannot move from FLOWERING to GROWING');

    expect(prisma.crop.update).not.toHaveBeenCalled();
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('keeps authorization before crop name validation', async () => {
    const farm = {
      id: 'farm-1',
      ownerId: 'user-1',
    };

    prisma.farm.findUnique.mockResolvedValue(farm);
    prisma.crop.create.mockResolvedValue({
      id: 'crop-1',
    });

    registry.validateResourceField.mockReturnValue({
      valid: true,
      value: 'Rice',
      errors: [],
    });

    await service.create(
      'user-1',
      UserRole.FARMER,
      {
        farmId: 'farm-1',
        name: '  Rice  ',
        season: 'KHARIF' as any,
      },
    );

    const authorizationOrder =
      authorization.assertCan.mock.invocationCallOrder[0];

    const registryOrder =
      registry.validateResourceField.mock.invocationCallOrder[0];

    expect(authorizationOrder).toBeLessThan(
      registryOrder,
    );

    expect(
      authorization.assertCan,
    ).toHaveBeenCalledWith({
      user: {
        userId: 'user-1',
        role: UserRole.FARMER,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.CREATE,
      farmId: 'farm-1',
      ownerId: 'user-1',
    });
  });
});
