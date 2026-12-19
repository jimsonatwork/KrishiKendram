import { BadRequestException, ConflictException } from '@nestjs/common';
import { ContactChangeService } from './contact-change.service';

describe('ContactChangeService', () => {
  const now = new Date();
  let service: ContactChangeService;
  let prisma: any;
  let tx: any;
  let registry: any;
  let audit: any;
  let config: any;

  beforeEach(() => {
    tx = {
      contactChangeChallenge: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), create: jest.fn().mockResolvedValue({ id: 'challenge-1' }) },
      user: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue({ id: 'user-1', name: 'Farmer', email: 'old@example.com', mobile: '9999999999', role: 'FARMER', status: 'ACTIVE', preferredLanguage: 'en', preferredInputMethod: 'MIXED', profileCompletion: 50, isVerified: false }),
        update: jest.fn().mockImplementation(async ({ data, where }: any) => ({ id: where.id, name: 'Farmer', email: data.email ?? 'old@example.com', mobile: data.mobile ?? '9999999999', role: 'FARMER', status: 'ACTIVE', preferredLanguage: 'en', preferredInputMethod: 'MIXED', profileCompletion: 50, isVerified: false })),
      },
      userHistory: { findFirst: jest.fn().mockResolvedValue({ version: 2 }), create: jest.fn().mockResolvedValue({}) },
    };
    prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'user-1', email: 'old@example.com', mobile: '9999999999', status: 'ACTIVE' }), findFirst: jest.fn().mockResolvedValue(null) },
      contactChangeChallenge: {
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(async (callback: any) => callback(tx)),
    };
    registry = { validateField: jest.fn((_field: string, value: string) => ({ valid: true, value })) };
    audit = { create: jest.fn().mockResolvedValue({}), createInTransaction: jest.fn().mockResolvedValue({}) };
    config = { get: jest.fn((key: string) => ({ SMTP_HOST: 'smtp.example.test', EMAIL_FROM: 'noreply@example.test', CONTACT_CHANGE_PEPPER: 'test-pepper' } as any)[key]), getOrThrow: jest.fn(() => 'test-jwt-secret') };
    service = new ContactChangeService(prisma, config, registry, audit);
    (service as any).sendEmail = jest.fn().mockResolvedValue(undefined);
    (service as any).sendSms = jest.fn().mockResolvedValue(undefined);
  });

  it('stores only a hashed verifier and encrypted pending contact; never returns the code', async () => {
    const result = await service.request('user-1', 'EMAIL', 'NEW@EXAMPLE.COM', '127.0.0.1');
    const data = tx.contactChangeChallenge.create.mock.calls[0][0].data;
    const sentCode = (service as any).sendEmail.mock.calls[0][1];
    expect(data.targetHash).not.toBe('new@example.com');
    expect(data.targetCiphertext).not.toBe('new@example.com');
    expect(data.tokenHash).not.toBe(sentCode);
    expect(data.expiresAt.getTime()).toBeGreaterThan(now.getTime());
    expect(result.message).not.toContain(sentCode);
    expect(audit.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'USER_CONTACT_CHANGE_REQUESTED' }));
  });

  it('rejects a contact already owned by another account', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'another-user' });
    await expect(service.request('user-1', 'EMAIL', 'taken@example.com')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an invalid or expired challenge without changing the user', async () => {
    await expect(service.confirm('user-1', '123456')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('updates contact, appends user history and audits in one transaction after confirmation', async () => {
    const value = 'new@example.com';
    const targetCiphertext = (service as any).encrypt(value);
    const targetHash = (service as any).hash(value);
    const tokenHash = (service as any).hash('123456');
    prisma.contactChangeChallenge.findFirst.mockResolvedValue({ id: 'challenge-1', channel: 'EMAIL', targetHash, targetCiphertext });
    const result = await service.confirm('user-1', '123456');
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'user-1' }, data: { email: value } }));
    expect(tx.userHistory.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'USER_CONTACT_VERIFIED_CHANGE', changedFields: ['email'] }) }));
    expect(audit.createInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({ action: 'USER_EMAIL_CHANGED' }));
    expect(result.message).toContain('verified and updated');
    expect(tokenHash).toBeTruthy();
  });
});
