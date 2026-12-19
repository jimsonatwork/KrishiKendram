import { BadRequestException, ForbiddenException } from '@nestjs/common';

import { UsersService } from './users.service';

describe('UsersService - centralized field policy', () => {
  const prisma = {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    userHistory: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    resourceRelationship: {
      findMany: jest.fn(),
    },
    authSession: {
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(async (callback) =>
      callback(prisma),
    ),
  } as any;

  const registry = {
    validateResourceField: jest.fn(),
    validateField: jest.fn(),
  } as any;

  const auditService = {
    create: jest.fn(),
    createInTransaction: jest.fn(),
  } as any;

  let service: UsersService;

  beforeEach(() => {
    jest.clearAllMocks();
    auditService.createInTransaction.mockReset();
    auditService.createInTransaction.mockResolvedValue(undefined);

    prisma.user.findUnique.mockResolvedValue({
      id: 'user-id',
      name: 'Test User',
      email: 'test@example.com',
      status: 'ACTIVE',
      role: 'FARMER',
    });

    registry.validateField.mockReturnValue({
      valid: true,
      value: 'password123',
      errors: [],
    });

    registry.validateResourceField.mockReturnValue({
      valid: true,
      value: undefined,
      errors: [],
    });

    service = new UsersService(
      prisma,
      registry,
      auditService,
    );
  });

  it('uses Registry-normalized name and email when creating a user', async () => {
    registry.validateResourceField
      .mockReturnValueOnce({
        valid: true,
        value: 'Normalized Name',
        errors: [],
      })
      .mockReturnValueOnce({
        valid: true,
        value: 'normalized@example.com',
        errors: [],
      })
      .mockReturnValueOnce({
        valid: true,
        value: 'FARMER',
        errors: [],
      });

    prisma.user.findFirst.mockResolvedValue(null);

    prisma.user.create.mockResolvedValue({
      id: 'user-1',
      name: 'Normalized Name',
      email: 'normalized@example.com',
      passwordHash: 'secret-hash',
      refreshTokenHash: null,
      role: 'FARMER',
      status: 'PENDING',
    });

    const result = await service.create({
      name: '  Original Name  ',
      email: '  ORIGINAL@EXAMPLE.COM  ',
      password: 'password123',
    });

    expect(
      registry.validateResourceField,
    ).toHaveBeenNthCalledWith(
      1,
      'user',
      'name',
      '  Original Name  ',
    );

    expect(
      registry.validateResourceField,
    ).toHaveBeenNthCalledWith(
      2,
      'user',
      'email',
      '  ORIGINAL@EXAMPLE.COM  ',
    );

    expect(
      registry.validateResourceField,
    ).toHaveBeenNthCalledWith(
      3,
      'user',
      'role',
      'FARMER',
    );

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Normalized Name',
        email: 'normalized@example.com',
        passwordHash: expect.any(String),
        role: 'FARMER',
      }),
    });
    expect(auditService.createInTransaction).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        action: 'USER_CREATED',
        resourceId: 'user-1',
      }),
    );

    expect(result).not.toHaveProperty(
      'passwordHash',
    );
  });

  it('fails administrator user creation when its transactional audit write fails', async () => {
    registry.validateResourceField
      .mockReturnValueOnce({ valid: true, value: 'Normalized Name', errors: [] })
      .mockReturnValueOnce({ valid: true, value: 'normalized@example.com', errors: [] })
      .mockReturnValueOnce({ valid: true, value: 'FARMER', errors: [] });
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'user-1', name: 'Normalized Name', email: 'normalized@example.com',
      passwordHash: 'secret-hash', role: 'FARMER',
    });
    auditService.createInTransaction.mockRejectedValue(new Error('audit unavailable'));

    await expect(service.create({
      name: 'Normalized Name', email: 'normalized@example.com', password: 'password123',
    })).rejects.toThrow('audit unavailable');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid Registry name result', async () => {
    registry.validateResourceField.mockReturnValue({
      valid: false,
      value: '   ',
      errors: ['Field must contain at least 1 character.'],
    });

    await expect(
      service.create({
        name: '   ',
        email: 'test@example.com',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(
      prisma.user.create,
    ).not.toHaveBeenCalled();
  });

  it('rejects an invalid Registry email result', async () => {
    registry.validateResourceField
      .mockReturnValueOnce({
        valid: true,
        value: 'Valid Name',
        errors: [],
      })
      .mockReturnValueOnce({
        valid: false,
        value: 'invalid',
        errors: ['Field has an invalid format.'],
      });

    await expect(
      service.create({
        name: 'Valid Name',
        email: 'invalid',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(
      prisma.user.create,
    ).not.toHaveBeenCalled();
  });

  it('rejects a password shorter than the canonical minimum', async () => {
    registry.validateResourceField
      .mockReturnValueOnce({
        valid: true,
        value: 'Valid Name',
        errors: [],
      })
      .mockReturnValueOnce({
        valid: true,
        value: 'valid@example.com',
        errors: [],
      });

    registry.validateField.mockReturnValue({
      valid: false,
      value: '1234567',
      errors: [
        'Field must be at least 8 characters long.',
      ],
    });

    await expect(
      service.create({
        name: 'Valid Name',
        email: 'valid@example.com',
        password: '1234567',
      }),
    ).rejects.toThrow(
      'Field must be at least 8 characters long.',
    );

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('accepts a password that satisfies the canonical minimum', async () => {
    registry.validateResourceField
      .mockReturnValueOnce({
        valid: true,
        value: 'Valid Name',
        errors: [],
      })
      .mockReturnValueOnce({
        valid: true,
        value: 'valid@example.com',
        errors: [],
      });

    registry.validateField.mockReturnValue({
      valid: true,
      value: '12345678',
      errors: [],
    });

    await service.create({
      name: 'Valid Name',
      email: 'valid@example.com',
      password: '12345678',
    });

    expect(registry.validateField).toHaveBeenCalledWith(
      'userPassword',
      '12345678',
    );

    expect(prisma.user.create).toHaveBeenCalled();
  });


  it('rejects an invalid role during update', async () => {
    prisma.user.findUnique.mockImplementation(async ({ where }: any) => where.id === 'super-admin-id'
      ? { id: 'super-admin-id', email: 'root-admin@example.test', role: 'SUPER_ADMIN', status: 'ACTIVE' }
      : { id: 'user-id', name: 'Test User', email: 'test@example.com', status: 'ACTIVE', role: 'FARMER' });
    registry.validateResourceField.mockImplementation(
      (
        resource: string,
        field: string,
      ) => {
        if (resource === 'user' && field === 'role') {
          return {
            valid: false,
            value: undefined,
            errors: ['Invalid User role'],
          }
        }

        return {
          valid: true,
          value: undefined,
          errors: [],
        }
      },
    )

    await expect(
      service.update(
        'user-id',
        {
          role: 'INVALID_ROLE' as any,
        },
        'super-admin-id',
      ),
    ).rejects.toThrow(
      BadRequestException,
    )
  })

  it('prevents an Admin from assigning a privileged user role through generic UPDATE', async () => {
    prisma.user.findUnique.mockImplementation(async ({ where }: any) => where.id === 'admin-id'
      ? { id: 'admin-id', email: 'admin@example.test', role: 'ADMIN', status: 'ACTIVE' }
      : { id: 'user-id', name: 'Test User', email: 'test@example.com', status: 'ACTIVE', role: 'FARMER' });

    await expect(service.update('user-id', { role: 'SUPER_ADMIN' as any }, 'admin-id'))
      .rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('prevents an Admin from restoring a historical version that elevates a user to Super Admin', async () => {
    prisma.user.findUnique.mockImplementation(async ({ where }: any) => where.id === 'admin-id'
      ? { id: 'admin-id', email: 'admin@example.test', role: 'ADMIN', status: 'ACTIVE' }
      : { id: 'user-id', name: 'Test User', email: 'test@example.com', mobile: null, status: 'ACTIVE', role: 'FARMER', preferredLanguage: 'en', preferredInputMethod: 'TEXT', profileCompletion: 100, isVerified: true });
    prisma.userHistory.findUnique.mockResolvedValue({
      userId: 'user-id',
      version: 1,
      beforeData: { id: 'user-id', name: 'Test User', email: 'test@example.com', mobile: null, role: 'SUPER_ADMIN', status: 'ACTIVE', preferredLanguage: 'en', preferredInputMethod: 'TEXT', profileCompletion: 100, isVerified: true },
    });

    await expect(service.restoreVersion('user-id', 1, 'admin-id'))
      .rejects.toThrow('Only an active Super Admin may restore privileged user roles or status');

    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('requires the deletion workflow rather than a normal status update', async () => {
    await expect(service.update('user-id', { status: 'PENDING_DELETE' as any }))
      .rejects.toThrow('Use the dedicated user deletion workflow to mark an account for deletion');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('prevents an Admin from restoring a Super Admin account', async () => {
    prisma.user.findUnique.mockImplementation(async ({ where }: any) => where.id === 'admin-id'
      ? { id: 'admin-id', email: 'admin@example.test', role: 'ADMIN', status: 'ACTIVE' }
      : { id: 'user-id', name: 'Root Admin', email: 'root@example.test', status: 'PENDING_DELETE', role: 'SUPER_ADMIN' });

    await expect(service.restore('user-id', 'admin-id'))
      .rejects.toThrow('Only an active Super Admin may restore a Super Admin account');

    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('requires the canonical God identity to restore the canonical God account', async () => {
    prisma.user.findUnique.mockImplementation(async ({ where }: any) => where.id === 'super-admin-id'
      ? { id: 'super-admin-id', email: 'another-super-admin@example.test', role: 'SUPER_ADMIN', status: 'ACTIVE' }
      : { id: 'user-id', name: 'Root Admin', email: 'jimson@jimson.jimson', status: 'PENDING_DELETE', role: 'SUPER_ADMIN' });

    await expect(service.restore('user-id', 'super-admin-id'))
      .rejects.toThrow('Only an active Super Admin may restore a Super Admin account');

    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('prevents an Admin from bulk-deleting a Super Admin account', async () => {
    const superAdmin = { id: 'target-super-admin', name: 'Root Admin', email: 'root@example.test', mobile: null, role: 'SUPER_ADMIN', status: 'ACTIVE', preferredLanguage: 'en', preferredInputMethod: 'TEXT', profileCompletion: 100, isVerified: true, passwordHash: 'hash', lastLoginAt: null, lastSeenAt: null, createdAt: new Date(), updatedAt: new Date() };
    prisma.user.findMany.mockResolvedValue([superAdmin]);
    prisma.user.findUnique.mockResolvedValue({ id: 'admin-id', email: 'admin@example.test', role: 'ADMIN', status: 'ACTIVE' });
    prisma.user.count.mockResolvedValue(2);

    await expect(service.bulkDelete(['target-super-admin'], 'admin-id'))
      .rejects.toThrow('Only an active Super Admin may delete a Super Admin account');

    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('rejects an invalid status during update', async () => {
    prisma.user.findUnique.mockImplementation(async ({ where }: any) => where.id === 'super-admin-id'
      ? { id: 'super-admin-id', email: 'root-admin@example.test', role: 'SUPER_ADMIN', status: 'ACTIVE' }
      : { id: 'user-id', name: 'Test User', email: 'test@example.com', status: 'ACTIVE', role: 'FARMER' });
    registry.validateResourceField.mockImplementation(
      (
        resource: string,
        field: string,
      ) => {
        if (resource === 'user' && field === 'status') {
          return {
            valid: false,
            value: undefined,
            errors: ['Invalid User status'],
          }
        }

        return {
          valid: true,
          value: undefined,
          errors: [],
        }
      },
    )

    await expect(
      service.update(
        'user-id',
        {
          status: 'INVALID_STATUS' as any,
        },
        'super-admin-id',
      ),
    ).rejects.toThrow(
      BadRequestException,
    )
  })

  it('requires the explicit restore endpoint to reactivate a pending-delete user', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'user-id',
      name: 'Pending User',
      email: 'pending@example.com',
      status: 'PENDING_DELETE',
      role: 'FARMER',
    })

    await expect(
      service.update('user-id', { status: 'ACTIVE' as any }),
    ).rejects.toThrow(
      'Users pending deletion must be restored through the restore endpoint',
    )

    expect(prisma.user.update).not.toHaveBeenCalled()
  })

  it('rechecks pending-delete status inside the restore transaction', async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce({
        id: 'user-id',
        name: 'Pending User',
        email: 'pending@example.com',
        status: 'PENDING_DELETE',
        role: 'FARMER',
      })
      .mockResolvedValueOnce({
        id: 'user-id',
        name: 'Active User',
        email: 'active@example.com',
        status: 'ACTIVE',
        role: 'FARMER',
      })

    await expect(
      service.restore('user-id', 'admin-id'),
    ).rejects.toThrow('Only users pending deletion can be restored')

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.user.update).not.toHaveBeenCalled()
  })

  it('rejects an invalid preferred input method during update', async () => {
    registry.validateResourceField.mockImplementation(
      (
        resource: string,
        field: string,
      ) => {
        if (
          resource === 'user' &&
          field === 'preferredInputMethod'
        ) {
          return {
            valid: false,
            value: undefined,
            errors: ['Invalid User preferred input method'],
          }
        }

        return {
          valid: true,
          value: undefined,
          errors: [],
        }
      },
    )

    await expect(
      service.update(
        'user-id',
        {
          preferredInputMethod: 'INVALID_METHOD' as any,
        },
      ),
    ).rejects.toThrow(
      BadRequestException,
    )
  })

  it('rejects an invalid verification flag during update', async () => {
    registry.validateResourceField.mockImplementation(
      (
        resource: string,
        field: string,
      ) => {
        if (resource === 'user' && field === 'isVerified') {
          return {
            valid: false,
            value: undefined,
            errors: ['Invalid User verification flag'],
          }
        }

        return {
          valid: true,
          value: undefined,
          errors: [],
        }
      },
    )

    await expect(
      service.update(
        'user-id',
        {
          isVerified: 'invalid' as any,
        },
      ),
    ).rejects.toThrow(
      BadRequestException,
    )
  })

  it('returns a bounded chronological resource relationship history for a user', async () => {
    const relationships = [
      {
        id: 'relationship-1',
        resourceType: 'farmAsset',
        resourceId: 'asset-1',
        relationshipType: 'OWNER',
        status: 'TERMINATED',
        validFrom: new Date('2026-09-01T00:00:00.000Z'),
        validUntil: new Date('2026-09-20T00:00:00.000Z'),
        endedAt: new Date('2026-09-20T00:00:00.000Z'),
        endedReason: 'Transferred',
        evidenceId: null,
        createdBy: 'actor-1',
        updatedBy: 'actor-1',
        createdAt: new Date('2026-09-01T00:00:00.000Z'),
        updatedAt: new Date('2026-09-20T00:00:00.000Z'),
      },
    ]

    prisma.resourceRelationship.findMany.mockResolvedValue(relationships)

    const result = await service.getRelationshipHistory('user-id', 999)

    expect(result).toEqual(relationships)
    expect(prisma.resourceRelationship.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-id' },
        take: 200,
      }),
    )
  })

  it('rejects an invalid password during update', async () => {
    registry.validateField.mockReturnValue({
      valid: false,
      value: '1234567',
      errors: [
        'Field must be at least 8 characters long.',
      ],
    });

    await expect(
      service.update(
        'user-id',
        {
          password: '1234567',
        },
        'actor-id',
      ),
    ).rejects.toThrow(
      'Field must be at least 8 characters long.',
    );

    expect(prisma.user.update).not.toHaveBeenCalled();
  });


});
