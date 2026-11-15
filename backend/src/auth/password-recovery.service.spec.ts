import { BadRequestException, HttpException } from '@nestjs/common';
import { PasswordRecoveryService } from './password-recovery.service';

describe('PasswordRecoveryService', () => {
  const prisma: any = {
    passwordRecoveryChallenge: {
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    user: { findFirst: jest.fn(), update: jest.fn() },
    authSession: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const config: any = {
    get: jest.fn((key: string) => key === 'JWT_SECRET' ? 'test-pepper' : undefined),
    getOrThrow: jest.fn(() => 'test-pepper'),
  };
  const registry: any = {
    validateField: jest.fn(() => ({ valid: true, errors: [] })),
  };
  const audit: any = {
    create: jest.fn(),
    createInTransaction: jest.fn(),
  };
  let service: PasswordRecoveryService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.passwordRecoveryChallenge.count.mockResolvedValue(0);
    prisma.passwordRecoveryChallenge.create.mockResolvedValue({ id: 'challenge-1' });
    prisma.passwordRecoveryChallenge.update.mockResolvedValue({});
    prisma.passwordRecoveryChallenge.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation((callback: (tx: any) => Promise<unknown>) => callback(prisma));
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.update.mockResolvedValue({});
    prisma.authSession.updateMany.mockResolvedValue({ count: 2 });
    audit.create.mockResolvedValue({});
    audit.createInTransaction.mockResolvedValue({});
    service = new PasswordRecoveryService(prisma, config, registry, audit);
  });

  it('returns the same generic response for an unknown email', async () => {
    const result = await service.request('unknown@example.com', '127.0.0.1');
    expect(result.message).toContain('If an account matches');
    expect(prisma.passwordRecoveryChallenge.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ userId: null, tokenHash: null, channel: 'EMAIL' }),
    }));
  });

  it('throttles repeated recovery requests without disclosing account state', async () => {
    prisma.passwordRecoveryChallenge.count.mockResolvedValueOnce(3).mockResolvedValueOnce(0);
    await expect(service.request('farmer@example.com', '127.0.0.1'))
      .rejects.toBeInstanceOf(HttpException);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it('resets a password once and revokes all active sessions', async () => {
    prisma.passwordRecoveryChallenge.findFirst.mockResolvedValue({
      id: 'challenge-1',
      userId: 'user-1',
    });
    const result = await service.reset('one-time-token', 'NewSecurePassword123!', '127.0.0.1');
    expect(result.message).toContain('password has been reset');
    expect(prisma.passwordRecoveryChallenge.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'challenge-1', consumedAt: null }),
    }));
    expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'user-1' },
      data: expect.objectContaining({ refreshTokenHash: null, failedLoginCount: 0, lockedUntil: null }),
    }));
    expect(prisma.authSession.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'user-1', revokedAt: null },
    }));
    expect(audit.createInTransaction).toHaveBeenCalled();
  });

  it('rejects invalid or expired recovery tokens', async () => {
    prisma.passwordRecoveryChallenge.findFirst.mockResolvedValue(null);
    await expect(service.reset('expired-token', 'NewSecurePassword123!'))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects passwords that fail the central registry policy', async () => {
    registry.validateField.mockReturnValueOnce({ valid: false, errors: ['Password policy failed.'] });
    await expect(service.reset('valid-token', 'weak'))
      .rejects.toThrow('Password policy failed.');
    expect(prisma.passwordRecoveryChallenge.findFirst).not.toHaveBeenCalled();
  });
});
