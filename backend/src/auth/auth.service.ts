import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { JwtService } from '@nestjs/jwt';

import { Prisma, UserStatus } from '@prisma/client';

import * as bcrypt from 'bcrypt';

import { generateMemberId } from '../platform/identity/member-id';

import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../platform/audit/audit.service';
import { RegistryService } from '../platform/registry/registry.service';

import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly registry: RegistryService,
    private readonly auditService: AuditService,
  ) {}

  async register(dto: RegisterDto) {
    const name =
      this.validateUserField(
        'name',
        dto.name,
      ) as string;

    let normalizedEmail:
      | string
      | null
      | undefined;

    if (dto.email !== undefined) {
      const value =
        this.validateUserField(
          'email',
          dto.email,
        );

      normalizedEmail =
        value === null ||
        value === undefined
          ? null
          : String(value);
    }

    let normalizedMobile:
      | string
      | null
      | undefined;

    if (dto.mobile !== undefined) {
      const value =
        this.validateUserField(
          'mobile',
          dto.mobile,
        );

      normalizedMobile =
        value === null ||
        value === undefined ||
        value === ''
          ? null
          : String(value);
    }

    const passwordResult =
      this.registry.validateField(
        'userPassword',
        dto.password,
      );

    if (!passwordResult.valid) {
      throw new BadRequestException(
        passwordResult.errors.join(' '),
      );
    }

    let normalizedPreferredLanguage:
      | string
      | null
      | undefined;

    if (
      dto.preferredLanguage !== undefined
    ) {
      const value =
        this.validateUserField(
          'preferredLanguage',
          dto.preferredLanguage,
        );

      normalizedPreferredLanguage =
        value === ''
          ? null
          : String(value);
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      12,
    );

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          memberId: generateMemberId(),
          name,
          email: normalizedEmail,
          mobile: normalizedMobile,
          preferredLanguage:
            normalizedPreferredLanguage,
          preferredInputMethod:
            dto.preferredInputMethod,
          passwordHash,
        },
      });

      await this.auditService.createInTransaction(tx, {
        action: 'USER_CREATED',
        resourceType: 'USER',
        resourceId: created.id,
        description: `User ${created.name} registered`,
        metadata: {
          result: 'SUCCESS',
          email: created.email,
          mobile: created.mobile,
          role: created.role,
        },
      });

      return created;
    });

    const {
      passwordHash: _,
      ...result
    } = user;

    return result;
  }

  async login(dto: LoginDto, userAgent?: string) {
    const identifier = dto.identifier.trim();
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { mobile: identifier }] },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('This account is not active');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      await this.recordFailedLogin(user.id);
      throw new UnauthorizedException('Invalid credentials');
    }

    const sessionId = randomUUID();
    const refreshExpiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const payload = {
      sub: user.id,
      role: user.role,
      authorityTier: user.authorityTier,
      sid: sessionId,
    };
    const accessToken = await this.jwtService.signAsync(payload);
    const refreshToken = await this.jwtService.signAsync(payload, { expiresIn: '7d' });
    const refreshTokenHash = await bcrypt.hash(refreshToken, 12);

    const safeUser = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: { id: user.id, status: UserStatus.ACTIVE, passwordHash: user.passwordHash },
        data: {
          refreshTokenHash: null,
          failedLoginCount: 0,
          lockedUntil: null,
          lastLoginAt: now,
          lastSeenAt: now,
        },
      });
      if (changed.count !== 1) {
        throw new UnauthorizedException('Account credentials changed. Please sign in again.');
      }

      await tx.authSession.create({
        data: {
          id: sessionId,
          userId: user.id,
          refreshTokenHash,
          userAgent: userAgent?.slice(0, 512) || null,
          expiresAt: refreshExpiresAt,
        },
      });

      await this.auditService.createInTransaction(tx, {
        actorId: user.id,
        action: 'LOGIN',
        resourceType: 'USER',
        resourceId: user.id,
        description: 'User ' + user.name + ' logged in',
        metadata: { sessionId },
      });

      const {
        passwordHash: _passwordHash,
        refreshTokenHash: _refreshHash,
        failedLoginCount: _failed,
        lockedUntil: _locked,
        ...safe
      } = user;
      return {
        ...safe,
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: now,
        lastSeenAt: now,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return { accessToken, refreshToken, user: safeUser };
  }

  private async recordFailedLogin(userId: string): Promise<void> {
    const now = new Date();
    const outcome = await this.prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({
        where: { id: userId }, select: { failedLoginCount: true, lockedUntil: true },
      });
      if (!current) return null;
      if (current.lockedUntil && current.lockedUntil > now) {
        return { attempts: current.failedLoginCount, lockedUntil: current.lockedUntil };
      }
      const previousAttempts = current.lockedUntil && current.lockedUntil <= now ? 0 : current.failedLoginCount;
      const attempts = previousAttempts + 1;
      const lockedUntil = attempts >= 5 ? new Date(now.getTime() + 15 * 60_000) : null;
      await tx.user.update({ where: { id: userId }, data: { failedLoginCount: attempts, lockedUntil } });
      return { attempts, lockedUntil };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (outcome) {
      await this.auditService.create({
        action: 'LOGIN_FAILED', resourceType: 'USER', resourceId: userId,
        description: 'A sign-in attempt failed.',
        metadata: { attempts: outcome.attempts, lockedUntil: outcome.lockedUntil?.toISOString() ?? null },
      });
    }
  }

  async me(userId: string) {
    const dbUser = await this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        lastSeenAt: new Date(),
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

    return dbUser;
  }

  async logout(userId: string, sessionId: string) {
    if (!sessionId) throw new UnauthorizedException('Session is invalid. Sign in again.');
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.authSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now, revokeReason: 'USER_LOGOUT' },
      });
      if (revoked.count !== 1) throw new UnauthorizedException('Session is already revoked or expired.');
      await tx.user.updateMany({
        where: { id: userId },
        data: { refreshTokenHash: null, lastSeenAt: now },
      });
      await this.auditService.createInTransaction(tx, {
        actorId: userId,
        action: 'LOGOUT',
        resourceType: 'USER',
        resourceId: userId,
        description: 'User logged out',
        metadata: { sessionId },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { message: 'Logged out successfully' };
  }

  async listSessions(userId: string, currentSessionId: string) {
    const now = new Date();
    const sessions = await this.prisma.authSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { lastUsedAt: 'desc' },
      select: {
        id: true,
        userAgent: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
    });
    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string) {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.authSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now, revokeReason: 'USER_REVOKED' },
      });
      if (revoked.count !== 1) throw new NotFoundException('Active session not found.');
      await this.auditService.createInTransaction(tx, {
        actorId: userId,
        action: 'SESSION_REVOKED',
        resourceType: 'USER',
        resourceId: userId,
        description: 'User revoked a device session.',
        metadata: { sessionId },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { message: 'Session revoked successfully' };
  }

  async revokeOtherSessions(userId: string, currentSessionId: string) {
    if (!currentSessionId) throw new UnauthorizedException('Session is invalid. Sign in again.');
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const revoked = await tx.authSession.updateMany({
        where: {
          userId,
          id: { not: currentSessionId },
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { revokedAt: now, revokeReason: 'USER_REVOKED_OTHERS' },
      });
      await this.auditService.createInTransaction(tx, {
        actorId: userId,
        action: 'OTHER_SESSIONS_REVOKED',
        resourceType: 'USER',
        resourceId: userId,
        description: 'User revoked all other device sessions.',
        metadata: { currentSessionId, revokedCount: revoked.count },
      });
      return { revokedCount: revoked.count };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async refresh(dto: RefreshTokenDto) {
    let payload: { sub?: string; sid?: string };
    try {
      payload = await this.jwtService.verifyAsync(dto.refreshToken);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (!payload.sub) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (!payload.sid) {
      return this.migrateLegacyRefreshToken(dto.refreshToken, payload.sub);
    }

    const [user, session] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: payload.sub } }),
      this.prisma.authSession.findUnique({ where: { id: payload.sid } }),
    ]);
    const now = new Date();
    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      !session ||
      session.userId !== user.id ||
      session.revokedAt ||
      session.expiresAt <= now
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const valid = await bcrypt.compare(dto.refreshToken, session.refreshTokenHash);
    if (!valid) throw new UnauthorizedException('Invalid refresh token');

    const refreshExpiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const newPayload = {
      sub: user.id,
      role: user.role,
      authorityTier: user.authorityTier,
      sid: session.id,
    };
    const accessToken = await this.jwtService.signAsync(newPayload);
    const refreshToken = await this.jwtService.signAsync(newPayload, { expiresIn: '7d' });
    const refreshTokenHash = await bcrypt.hash(refreshToken, 12);

    await this.prisma.$transaction(async (tx) => {
      const activeUser = await tx.user.updateMany({
        where: { id: user.id, status: UserStatus.ACTIVE },
        data: { lastSeenAt: now },
      });
      if (activeUser.count !== 1) {
        throw new UnauthorizedException('Account is no longer active.');
      }

      const rotated = await tx.authSession.updateMany({
        where: {
          id: session.id,
          userId: user.id,
          refreshTokenHash: session.refreshTokenHash,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          refreshTokenHash,
          lastUsedAt: now,
          expiresAt: refreshExpiresAt,
        },
      });
      if (rotated.count !== 1) {
        throw new UnauthorizedException('Refresh token was already used. Sign in again.');
      }

      await this.auditService.createInTransaction(tx, {
        actorId: user.id,
        action: 'TOKEN_REFRESHED',
        resourceType: 'USER',
        resourceId: user.id,
        description: 'Session refresh token rotated.',
        metadata: { sessionId: session.id },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return { accessToken, refreshToken };
  }

  private async migrateLegacyRefreshToken(refreshToken: string, userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      !user.refreshTokenHash
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const valid = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!valid) throw new UnauthorizedException('Invalid refresh token');

    const now = new Date();
    const sessionId = randomUUID();
    const refreshExpiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const payload = {
      sub: user.id,
      role: user.role,
      authorityTier: user.authorityTier,
      sid: sessionId,
    };
    const accessToken = await this.jwtService.signAsync(payload);
    const nextRefreshToken = await this.jwtService.signAsync(payload, { expiresIn: '7d' });
    const refreshTokenHash = await bcrypt.hash(nextRefreshToken, 12);

    await this.prisma.$transaction(async (tx) => {
      const migrated = await tx.user.updateMany({
        where: {
          id: user.id,
          status: UserStatus.ACTIVE,
          refreshTokenHash: user.refreshTokenHash,
        },
        data: { refreshTokenHash: null, lastSeenAt: now },
      });
      if (migrated.count !== 1) {
        throw new UnauthorizedException('Refresh token was already migrated. Sign in again.');
      }

      await tx.authSession.create({
        data: {
          id: sessionId,
          userId: user.id,
          refreshTokenHash,
          userAgent: null,
          expiresAt: refreshExpiresAt,
        },
      });

      await this.auditService.createInTransaction(tx, {
        actorId: user.id,
        action: 'TOKEN_REFRESHED',
        resourceType: 'USER',
        resourceId: user.id,
        description: 'Legacy single-device session migrated to device session management.',
        metadata: { sessionId, migratedLegacySession: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return { accessToken, refreshToken: nextRefreshToken };
  }

  private validateUserField(
    fieldName: string,
    value: unknown,
  ): unknown {
    const result =
      this.registry.validateResourceField(
        'user',
        fieldName,
        value,
      );

    if (!result.valid) {
      throw new BadRequestException(
        result.errors.join(' '),
      );
    }

    return result.value;
  }

}
