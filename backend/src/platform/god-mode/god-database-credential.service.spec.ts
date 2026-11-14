import { ServiceUnavailableException } from '@nestjs/common';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GodDatabaseCredentialService } from './god-database-credential.service';

describe('GodDatabaseCredentialService', () => {
  let service: GodDatabaseCredentialService;
  let prisma: { $executeRawUnsafe: jest.Mock };
  let audit: { create: jest.Mock };
  let tempRoot: string;
  let backendDir: string;
  let envPath: string;
  let originalDatabaseUrl: string | undefined;
  let originalPostgresPassword: string | undefined;
  const originalEnv = 'DATABASE_URL=postgresql://kk_user:old-pass@localhost:5432/kk\nPOSTGRES_PASSWORD=old-pass\n';

  beforeEach(() => {
    originalDatabaseUrl = process.env.DATABASE_URL;
    originalPostgresPassword = process.env.POSTGRES_PASSWORD;
    process.env.DATABASE_URL = 'postgresql://kk_user:old-pass@localhost:5432/kk';
    process.env.POSTGRES_PASSWORD = 'old-pass';
    tempRoot = mkdtempSync(join(tmpdir(), 'kk-db-rotation-'));
    backendDir = join(tempRoot, 'backend');
    mkdirSync(backendDir, { recursive: true });
    envPath = join(tempRoot, '.env');
    writeFileSync(envPath, originalEnv, { mode: 0o600 });
    jest.spyOn(process, 'cwd').mockReturnValue(backendDir);
    prisma = { $executeRawUnsafe: jest.fn().mockResolvedValue(1) };
    audit = { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) };
    service = new GodDatabaseCredentialService(prisma as any, audit as any);
  });

  afterEach(() => {
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
    if (originalPostgresPassword === undefined) delete process.env.POSTGRES_PASSWORD;
    else process.env.POSTGRES_PASSWORD = originalPostgresPassword;
    jest.restoreAllMocks();
    rmSync(tempRoot, { recursive: true, force: true });
  });

  it('requires a meaningful reason before changing the database role', async () => {
    await expect(service.rotatePassword('new-password-123456', 'god-1', 'short'))
      .rejects.toThrow('meaningful database credential rotation reason');
    expect(prisma.$executeRawUnsafe).not.toHaveBeenCalled();
    expect(audit.create).not.toHaveBeenCalled();
  });

  it('updates the role and runtime credentials and records the actor/reason', async () => {
    const result = await service.rotatePassword(
      'new-password-123456',
      'god-1',
      'Rotate the primary credential after scheduled review',
    );

    expect(result).toMatchObject({ username: 'kk_user', host: 'localhost', database: 'kk', restartRequired: true });
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRawUnsafe.mock.calls[0][0]).toContain("WITH PASSWORD 'new-password-123456'");
    expect(readFileSync(envPath, 'utf8')).toContain('new-password-123456');
    expect(process.env.DATABASE_URL).toContain('new-password-123456');
    expect(process.env.POSTGRES_PASSWORD).toBe('new-password-123456');
    expect(audit.create).toHaveBeenCalledWith(expect.objectContaining({
      actorId: 'god-1',
      action: 'GOD_DATABASE_PASSWORD_ROTATED',
      metadata: expect.objectContaining({ reason: 'Rotate the primary credential after scheduled review' }),
    }));
  });

  it('rolls back the database role, .env and process environment if the audit event fails', async () => {
    audit.create.mockRejectedValueOnce(new Error('audit unavailable'));

    await expect(service.rotatePassword(
      'new-password-123456',
      'god-1',
      'Rotate the primary credential after scheduled review',
    )).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(prisma.$executeRawUnsafe).toHaveBeenCalledTimes(2);
    expect(prisma.$executeRawUnsafe.mock.calls[1][0]).toContain("WITH PASSWORD 'old-pass'");
    expect(readFileSync(envPath, 'utf8')).toBe(originalEnv);
    expect(process.env.DATABASE_URL).toBe('postgresql://kk_user:old-pass@localhost:5432/kk');
    expect(process.env.POSTGRES_PASSWORD).toBe('old-pass');
  });
});
