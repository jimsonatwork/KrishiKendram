import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService authentication controls', () => {
  const user = {
    id: 'user-1',
    name: 'Test Farmer',
    email: 'farmer@example.test',
    mobile: '+919999999999',
    passwordHash: 'password-hash',
    refreshTokenHash: 'stored-refresh-hash',
    role: 'FARMER',
    authorityTier: 'ADMINISTRATIVE',
    status: 'ACTIVE',
    failedLoginCount: 0,
    lockedUntil: null,
  };

  const prisma = {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  } as any;
  const jwt = {
    signAsync: jest.fn(),
    verifyAsync: jest.fn(),
  } as any;
  const registry = {
    validateResourceField: jest.fn(),
    validateField: jest.fn(),
  } as any;
  const audit = {
    create: jest.fn(),
    createInTransaction: jest.fn(),
  } as any;
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (tx: any) => Promise<unknown>) => callback(prisma));
    audit.create.mockResolvedValue(undefined);
    audit.createInTransaction.mockResolvedValue(undefined);
    service = new AuthService(prisma, jwt, registry, audit);
  });

  it('locks the account for 15 minutes on the fifth failed password attempt', async () => {
    prisma.user.findFirst.mockResolvedValue({ ...user, failedLoginCount: 4 });
    prisma.user.findUnique.mockResolvedValue({ failedLoginCount: 4, lockedUntil: null });
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(service.login({ identifier: 'farmer@example.test', password: 'wrong' } as any))
      .rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { failedLoginCount: 5, lockedUntil: expect.any(Date) },
    });
    const lockUntil = prisma.user.update.mock.calls[0][0].data.lockedUntil as Date;
    expect(lockUntil.getTime()).toBeGreaterThan(Date.now() + 14 * 60_000);
    expect(audit.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGIN_FAILED', resourceId: 'user-1' }));
  });

  it('rejects an account already inside its lockout window without checking the password', async () => {
    prisma.user.findFirst.mockResolvedValue({ ...user, lockedUntil: new Date(Date.now() + 60_000) });

    await expect(service.login({ identifier: 'farmer@example.test', password: 'correct' } as any))
      .rejects.toBeInstanceOf(UnauthorizedException);

    expect(bcrypt.compare).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('resets lockout state and writes login audit atomically after successful authentication', async () => {
    prisma.user.findFirst.mockResolvedValue({ ...user, failedLoginCount: 3 });
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    (jwt.signAsync as jest.Mock).mockResolvedValueOnce('access-token').mockResolvedValueOnce('refresh-token');
    (bcrypt.hash as jest.Mock).mockResolvedValue('new-refresh-hash');
    prisma.user.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.login({ identifier: 'farmer@example.test', password: 'correct' } as any);

    expect(result.accessToken).toBe('access-token');
    expect(result.refreshToken).toBe('refresh-token');
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(result.user).not.toHaveProperty('refreshTokenHash');
    expect(prisma.user.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'user-1', status: 'ACTIVE', passwordHash: 'password-hash' },
      data: expect.objectContaining({ failedLoginCount: 0, lockedUntil: null, refreshTokenHash: 'new-refresh-hash' }),
    }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(prisma, expect.objectContaining({ action: 'LOGIN' }));
  });

  it('rejects a concurrent refresh replay when another request already rotated the token', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'user-1' });
    prisma.user.findUnique.mockResolvedValue({ ...user });
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    (jwt.signAsync as jest.Mock).mockResolvedValueOnce('new-access').mockResolvedValueOnce('new-refresh');
    (bcrypt.hash as jest.Mock).mockResolvedValue('rotated-hash');
    prisma.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.refresh({ refreshToken: 'old-refresh' } as any))
      .rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.user.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'user-1', status: 'ACTIVE', refreshTokenHash: 'stored-refresh-hash' },
    }));
    expect(audit.createInTransaction).not.toHaveBeenCalled();
  });

  it('rotates a refresh token and audits it in the same transaction', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'user-1' });
    prisma.user.findUnique.mockResolvedValue({ ...user });
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    (jwt.signAsync as jest.Mock).mockResolvedValueOnce('new-access').mockResolvedValueOnce('new-refresh');
    (bcrypt.hash as jest.Mock).mockResolvedValue('rotated-hash');
    prisma.user.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.refresh({ refreshToken: 'old-refresh' } as any);

    expect(result).toEqual({ accessToken: 'new-access', refreshToken: 'new-refresh' });
    expect(audit.createInTransaction).toHaveBeenCalledWith(prisma, expect.objectContaining({ action: 'TOKEN_REFRESHED' }));
  });

  it('does not query a user when refresh-token verification fails', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('expired'));

    await expect(service.refresh({ refreshToken: 'expired' } as any))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });
});
