import { BadRequestException } from '@nestjs/common';

import { AuthService } from './auth.service';

describe('AuthService - centralized field policy', () => {
  const prisma = {
    user: {
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    authSession: {
      updateMany: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  } as any;

  const jwtService = {} as any;

  const registry = {
    validateResourceField: jest.fn(),
      validateField: jest.fn().mockReturnValue({
        valid: true,
        value: undefined,
        errors: [],
      }),
  } as any;

  const auditService = {
    create: jest.fn(),
    createInTransaction: jest.fn(),
  } as any;

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    auditService.createInTransaction.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation(
      async (callback: (tx: any) => Promise<unknown>) => callback(prisma),
    );

    service = new AuthService(
      prisma,
      jwtService,
      registry,
      auditService,
    );
  });

  it('uses Registry-normalized registration fields', async () => {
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
        value: '+919999999999',
        errors: [],
      })
      .mockReturnValueOnce({
        valid: true,
        value: 'en',
        errors: [],
      });

    prisma.user.create.mockResolvedValue({
      id: 'user-1',
      name: 'Normalized Name',
      email: 'normalized@example.com',
      mobile: '+919999999999',
      preferredLanguage: 'en',
      preferredInputMethod: 'MIXED',
      passwordHash: 'secret-hash',
      role: 'FARMER',
      status: 'PENDING',
    });

    const result = await service.register({
      name: '  Original Name  ',
      email: '  ORIGINAL@EXAMPLE.COM  ',
      mobile: ' +919999999999 ',
      password: 'password123',
      preferredLanguage: ' en ',
    } as any);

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
      'mobile',
      ' +919999999999 ',
    );

    expect(
      registry.validateResourceField,
    ).toHaveBeenNthCalledWith(
      4,
      'user',
      'preferredLanguage',
      ' en ',
    );

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Normalized Name',
        email: 'normalized@example.com',
        mobile: '+919999999999',
        preferredLanguage: 'en',
        passwordHash: expect.any(String),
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

  it('fails registration when its transactional audit write fails', async () => {
    registry.validateResourceField
      .mockReturnValueOnce({ valid: true, value: 'Normalized Name', errors: [] })
      .mockReturnValueOnce({ valid: true, value: 'normalized@example.com', errors: [] });
    prisma.user.create.mockResolvedValue({
      id: 'user-1', name: 'Normalized Name', email: 'normalized@example.com',
      mobile: null, passwordHash: 'secret-hash', role: 'FARMER',
    });
    auditService.createInTransaction.mockRejectedValue(new Error('audit unavailable'));

    await expect(service.register({
      name: 'Normalized Name', email: 'normalized@example.com', password: 'password123',
    } as any)).rejects.toThrow('audit unavailable');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('turns an invalid Registry name result into BadRequestException', async () => {
    registry.validateResourceField.mockReturnValue({
      valid: false,
      value: '',
      errors: ['Field is required.'],
    });

    await expect(
      service.register({
        name: '',
        password: 'password123',
      } as any),
    ).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(
      prisma.user.create,
    ).not.toHaveBeenCalled();
  });

  it('turns an invalid Registry email result into BadRequestException', async () => {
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
      service.register({
        name: 'Valid Name',
        email: 'invalid',
        password: 'password123',
      } as any),
    ).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(
      prisma.user.create,
    ).not.toHaveBeenCalled();
  });
  it('revokes only the current device session and audits logout atomically', async () => {
    prisma.authSession.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.updateMany.mockResolvedValue({ count: 1 });

    await expect(service.logout('user-1', 'session-1')).resolves.toEqual({
      message: 'Logged out successfully',
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.authSession.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'session-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: { gt: expect.any(Date) },
      },
      data: { revokedAt: expect.any(Date), revokeReason: 'USER_LOGOUT' },
    });
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { refreshTokenHash: null, lastSeenAt: expect.any(Date) },
    });
    expect(auditService.createInTransaction).toHaveBeenCalledWith(prisma, expect.objectContaining({
      actorId: 'user-1',
      action: 'LOGOUT',
      resourceId: 'user-1',
      metadata: { sessionId: 'session-1' },
    }));
  });

  it('lists only the authenticated user sessions and marks the current device', async () => {
    prisma.authSession.findMany.mockResolvedValue([
      { id: 'session-1', userAgent: 'Browser A', createdAt: new Date(), lastUsedAt: new Date(), expiresAt: new Date(Date.now() + 1000) },
      { id: 'session-2', userAgent: 'Browser B', createdAt: new Date(), lastUsedAt: new Date(), expiresAt: new Date(Date.now() + 1000) },
    ]);

    const sessions = await service.listSessions('user-1', 'session-1');

    expect(prisma.authSession.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'user-1', revokedAt: null, expiresAt: { gt: expect.any(Date) } },
    }));
    expect(sessions.map((session) => session.isCurrent)).toEqual([true, false]);
  });

  it('does not audit a session revocation when the session is not owned or active', async () => {
    prisma.authSession.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.revokeSession('user-1', 'someone-elses-session'))
      .rejects.toThrow('Active session not found.');
    expect(auditService.createInTransaction).not.toHaveBeenCalled();
  });

  it('revokes only other sessions and preserves the current session', async () => {
    prisma.authSession.updateMany.mockResolvedValue({ count: 2 });

    await expect(service.revokeOtherSessions('user-1', 'session-current'))
      .resolves.toEqual({ revokedCount: 2 });

    expect(prisma.authSession.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        userId: 'user-1',
        id: { not: 'session-current' },
        revokedAt: null,
      }),
      data: { revokedAt: expect.any(Date), revokeReason: 'USER_REVOKED_OTHERS' },
    }));
    expect(auditService.createInTransaction).toHaveBeenCalledWith(prisma, expect.objectContaining({
      action: 'OTHER_SESSIONS_REVOKED',
      metadata: { currentSessionId: 'session-current', revokedCount: 2 },
    }));
  });

  it('updates lastSeenAt and returns the safe current user profile', async () => {
    const lastSeenAt = new Date();

    prisma.user.update.mockResolvedValue({
      id: 'user-1',
      name: 'Jimson',
      email: 'jimson@example.com',
      mobile: '+919999999999',
      role: 'FARMER',
      status: 'ACTIVE',
      preferredLanguage: 'en',
      preferredInputMethod: 'MIXED',
      profileCompletion: 80,
      isVerified: true,
      lastLoginAt: lastSeenAt,
      lastSeenAt,
      createdAt: lastSeenAt,
      updatedAt: lastSeenAt,
    });

    const result = await service.me('user-1');

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: {
        id: 'user-1',
      },
      data: {
        lastSeenAt: expect.any(Date),
      },
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        role: true,
        authorityTier: true,
        status: true,
        preferredLanguage: true,
        preferredInputMethod: true,
        profileCompletion: true,
        isVerified: true,
        lastLoginAt: true,
        lastSeenAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    expect(result).toEqual(
      expect.objectContaining({
        id: 'user-1',
        name: 'Jimson',
        email: 'jimson@example.com',
      }),
    );
  });

});
