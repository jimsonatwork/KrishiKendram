import { BadRequestException } from '@nestjs/common';
import { UsersService } from './users.service';

describe('UsersService platform privacy consent', () => {
  let service: UsersService;
  const events: any[] = [];
  const tx: any = {
    userPrivacyConsentEvent: {
      findMany: jest.fn(async ({ where }: any) => events.filter((e) => e.userId === where.userId).sort((a,b) => b.createdAt.getTime()-a.createdAt.getTime())),
      findFirst: jest.fn(async ({ where }: any) => events.filter((e) => e.userId === where.userId && e.purpose === where.purpose).sort((a,b) => b.createdAt.getTime()-a.createdAt.getTime())[0] ?? null),
      create: jest.fn(async ({ data }: any) => { const e = { id: 'event-' + (events.length+1), ...data, createdAt: new Date(Date.now()+events.length) }; events.push(e); return e; }),
    },
  };
  const prisma: any = { userPrivacyConsentEvent: tx.userPrivacyConsentEvent, $transaction: jest.fn(async (fn: any) => fn(tx)) };
  const registry: any = { validateResourceField: jest.fn(() => ({ valid: true, value: undefined, errors: [] })) };
  const audit: any = { createInTransaction: jest.fn().mockResolvedValue(undefined) };

  beforeEach(() => {
    events.length = 0; jest.clearAllMocks();
    service = new UsersService(prisma, registry, audit);
  });

  it('starts with no consent and exposes current policy versions', async () => {
    const result = await service.getMyPrivacyConsents('user-a');
    expect(result.current).toHaveLength(4);
    expect(result.current.every((item) => item.decision === 'NOT_SET' && !item.granted)).toBe(true);
  });

  it('appends grant and revoke events and audits both decisions', async () => {
    const grant = await service.setMyPrivacyConsent('user-a', { purpose: 'AI_ASSISTANCE', granted: true });
    const revoke = await service.setMyPrivacyConsent('user-a', { purpose: 'AI_ASSISTANCE', granted: false });
    expect(grant.changed).toBe(true);
    expect(revoke.changed).toBe(true);
    expect(events.map((e) => e.decision)).toEqual(['GRANTED', 'REVOKED']);
    expect(audit.createInTransaction).toHaveBeenCalledTimes(2);
    expect((await service.getMyPrivacyConsents('user-a')).current.find((e) => e.purpose === 'AI_ASSISTANCE')?.granted).toBe(false);
  });

  it('does not create duplicate events for an unchanged decision', async () => {
    await service.setMyPrivacyConsent('user-a', { purpose: 'ANALYTICS', granted: true });
    const result = await service.setMyPrivacyConsent('user-a', { purpose: 'ANALYTICS', granted: true });
    expect(result.changed).toBe(false);
    expect(events).toHaveLength(1);
    expect(audit.createInTransaction).toHaveBeenCalledTimes(1);
  });

  it('rejects values that fail the central Registry policy', async () => {
    registry.validateResourceField.mockReturnValueOnce({ valid: false, value: undefined, errors: ['invalid purpose'] });
    await expect(service.setMyPrivacyConsent('user-a', { purpose: 'AI_ASSISTANCE', granted: true })).rejects.toBeInstanceOf(BadRequestException);
    expect(events).toHaveLength(0);
  });
});
