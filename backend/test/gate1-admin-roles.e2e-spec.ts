import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtService } from '@nestjs/jwt';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { AuthorizationService } from './../src/platform/authorization/authorization.service';
import { AuthorizationAction } from './../src/platform/authorization/authorization.types';

type RoleFixture = { id: string; role: string };

describe('Gate 1 live platform role boundaries (read-only)', () => {
  let app: INestApplication<App>;
  let tokens: Record<'admin' | 'administrativeSuperAdmin' | 'systemGod' | 'farmer', string>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await app.init();

    const prisma = app.get(PrismaService);
    const jwt = app.get(JwtService);
    const fixtures = {
      admin: await prisma.user.findFirst({ where: { role: 'ADMIN', authorityTier: 'ADMINISTRATIVE', status: 'ACTIVE' }, select: { id: true, role: true } }),
      administrativeSuperAdmin: await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', authorityTier: 'ADMINISTRATIVE', status: 'ACTIVE' }, select: { id: true, role: true } }),
      systemGod: await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', authorityTier: 'SYSTEM_GOD', status: 'ACTIVE' }, select: { id: true, role: true } }),
      farmer: await prisma.user.findFirst({ where: { role: 'FARMER', status: 'ACTIVE' }, select: { id: true, role: true } }),
    };

    for (const [name, user] of Object.entries(fixtures)) {
      if (!user) throw new Error('Missing active live-role fixture: ' + name);
    }
    const sign = (user: RoleFixture) => jwt.signAsync({ sub: user.id, role: user.role });
    tokens = {
      admin: await sign(fixtures.admin!),
      administrativeSuperAdmin: await sign(fixtures.administrativeSuperAdmin!),
      systemGod: await sign(fixtures.systemGod!),
      farmer: await sign(fixtures.farmer!),
    };
  });

  it('allows active Admin to inspect Registry reconciliation but denies Super Admin approval queue and God Mode', async () => {
    const reconciliation = await request(app.getHttpServer()).get('/api/v1/platform/permissions/reconciliation')
      .set('Authorization', 'Bearer ' + tokens.admin).expect(200);
    console.log('LIVE_REGISTRY_RECONCILIATION', JSON.stringify(reconciliation.body.summary));
    console.log('LIVE_STALE_RESOURCE_PERMISSIONS', JSON.stringify(reconciliation.body.stale));
    const roleGrantReconciliation = await request(app.getHttpServer()).get('/api/v1/platform/permissions/role-grant-reconciliation')
      .set('Authorization', 'Bearer ' + tokens.admin).expect(200);
    console.log('LIVE_REGISTRY_ROLE_GRANT_RECONCILIATION', JSON.stringify(roleGrantReconciliation.body.summary));
    const missingByCapability = roleGrantReconciliation.body.missing.reduce((result: Record<string, number>, item: { module: string; resource: string; action: string; scope: string }) => { const key = [item.module, item.resource, item.action, item.scope].join('|'); result[key] = (result[key] ?? 0) + 1; return result; }, {});
    console.log('LIVE_ROLE_GRANT_MISSING_BY_CAPABILITY', JSON.stringify(missingByCapability));
    await request(app.getHttpServer()).get('/api/v1/admin/super-control/governance-approvals')
      .set('Authorization', 'Bearer ' + tokens.admin).expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/god-mode/overview')
      .set('Authorization', 'Bearer ' + tokens.admin).expect(403);
  });

  it('allows administrative Super Admin to inspect Registry and the independent approval queue, but not God Mode root', async () => {
    await request(app.getHttpServer()).get('/api/v1/platform/permissions/reconciliation')
      .set('Authorization', 'Bearer ' + tokens.administrativeSuperAdmin).expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/super-control/governance-approvals')
      .set('Authorization', 'Bearer ' + tokens.administrativeSuperAdmin).expect(200)
      .expect(({ body }) => expect(Array.isArray(body)).toBe(true));
    await request(app.getHttpServer()).get('/api/v1/admin/god-mode/overview')
      .set('Authorization', 'Bearer ' + tokens.administrativeSuperAdmin).expect(403);
  });

  it('allows the active SYSTEM_GOD identity to access God Mode and Registry oversight', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/god-mode/overview')
      .set('Authorization', 'Bearer ' + tokens.systemGod).expect(200)
      .expect(({ body }) => expect(body.identity.authorityTier).toBe('SYSTEM_GOD'));
    await request(app.getHttpServer()).get('/api/v1/platform/permissions/reconciliation')
      .set('Authorization', 'Bearer ' + tokens.systemGod).expect(200);
  });

  it('allows active Buyer and Merchant accounts to read their own cross-sector Marketplace areas', async () => {
    const prisma = app.get(PrismaService);
    const jwt = app.get(JwtService);
    for (const role of ['BUYER', 'MERCHANT'] as const) {
      const user = await prisma.user.findFirst({ where: { role, status: 'ACTIVE' }, select: { id: true, role: true } });
      expect(user).toBeTruthy();
      const token = await jwt.signAsync({ sub: user!.id, role: user!.role });
      for (const path of [
        '/api/v1/marketplace/listings/mine',
        '/api/v1/marketplace/orders/mine',
        '/api/v1/marketplace/favorites/mine',
        '/api/v1/marketplace/messages/mine',
        '/api/v1/marketplace/rfqs/mine',
        '/api/v1/marketplace/profile/mine',
        '/api/v1/marketplace/buyer-profile/mine',
      ]) {
        const response = await request(app.getHttpServer()).get(path).set('Authorization', 'Bearer ' + token);
        if (response.status !== 200) console.log('MARKETPLACE_ROLE_PATH_FAILURE', role, path, response.status, JSON.stringify(response.body));
        expect(response.status).toBe(200);
      }
      await request(app.getHttpServer()).get('/api/v1/marketplace/tax-profiles')
        .set('Authorization', 'Bearer ' + token).expect(401);
    }
  });

  it('denies ordinary Farmer access to Registry administration, approval queue and God Mode', async () => {
    await request(app.getHttpServer()).get('/api/v1/platform/permissions/reconciliation')
      .set('Authorization', 'Bearer ' + tokens.farmer).expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/super-control/governance-approvals')
      .set('Authorization', 'Bearer ' + tokens.farmer).expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/god-mode/overview')
      .set('Authorization', 'Bearer ' + tokens.farmer).expect(403);
  });

  it('preserves stale FarmRecord UPDATE/DELETE rows but never treats them as declared authorization capabilities', async () => {
    const prisma = app.get(PrismaService);
    const authorization = app.get(AuthorizationService);
    const fixtures = [
      await prisma.user.findFirst({ where: { role: 'ADMIN', authorityTier: 'ADMINISTRATIVE', status: 'ACTIVE' }, select: { id: true, role: true } }),
      await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', authorityTier: 'ADMINISTRATIVE', status: 'ACTIVE' }, select: { id: true, role: true } }),
      await prisma.user.findFirst({ where: { role: 'FARMER', status: 'ACTIVE' }, select: { id: true, role: true } }),
    ];
    for (const user of fixtures) {
      expect(user).toBeTruthy();
      for (const action of [AuthorizationAction.UPDATE, AuthorizationAction.DELETE]) {
        await expect(authorization.can({
          user: { userId: user!.id, role: user!.role },
          module: 'farms',
          resource: 'farmRecord',
          action,
        })).resolves.toBe(false);
      }
    }
  });

  afterAll(async () => {
    await app.close();
  });
});
