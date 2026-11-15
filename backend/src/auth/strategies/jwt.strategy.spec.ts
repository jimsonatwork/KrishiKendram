import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy session enforcement', () => {
  const prisma = {
    authSession: { findFirst: jest.fn() },
    user: { findUnique: jest.fn() },
  } as any;
  const config = {
    getOrThrow: jest.fn().mockReturnValue('test-secret'),
  } as any;

  let strategy: JwtStrategy;

  beforeEach(() => {
    jest.clearAllMocks();
    strategy = new JwtStrategy(config, prisma);
  });

  it('rejects access tokens without a session identifier', async () => {
    await expect(strategy.validate({ sub: 'user-1' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.authSession.findFirst).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('rejects revoked or expired sessions before loading the user', async () => {
    prisma.authSession.findFirst.mockResolvedValue(null);

    await expect(strategy.validate({ sub: 'user-1', sid: 'session-1' }))
      .rejects.toThrow('Session is revoked or expired. Sign in again.');
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('accepts only an active session belonging to the token subject', async () => {
    prisma.authSession.findFirst.mockResolvedValue({ id: 'session-1' });
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      role: 'FARMER',
      authorityTier: 'ADMINISTRATIVE',
      status: 'ACTIVE',
    });

    await expect(strategy.validate({ sub: 'user-1', sid: 'session-1' }))
      .resolves.toEqual({
        userId: 'user-1',
        sessionId: 'session-1',
        role: 'FARMER',
        authorityTier: 'ADMINISTRATIVE',
      });

    expect(prisma.authSession.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'session-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: { gt: expect.any(Date) },
      }),
    }));
  });
});
