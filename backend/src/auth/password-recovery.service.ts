import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../platform/audit/audit.service';
import { RegistryService } from '../platform/registry/registry.service';

const GENERIC_RESPONSE = {
  message: 'If an account matches that email address, recovery instructions will be sent.',
};
const CHALLENGE_TTL_MS = 20 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 3;
const MAX_FAILED_ATTEMPTS = 5;

@Injectable()
export class PasswordRecoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly registry: RegistryService,
    private readonly audit: AuditService,
  ) {}

  async request(emailInput: string, ipAddress?: string, userAgent?: string) {
    const email = String(emailInput ?? '').trim().toLowerCase();
    const identifierHash = this.hash(email);
    const requestIpHash = ipAddress ? this.hash(ipAddress) : null;
    const now = new Date();
    const windowStart = new Date(now.getTime() - RATE_WINDOW_MS);

    const [identifierCount, ipCount] = await Promise.all([
      this.prisma.passwordRecoveryChallenge.count({
        where: { identifierHash, createdAt: { gte: windowStart } },
      }),
      requestIpHash
        ? this.prisma.passwordRecoveryChallenge.count({
            where: { requestIpHash, createdAt: { gte: windowStart } },
          })
        : Promise.resolve(0),
    ]);

    if (identifierCount >= MAX_REQUESTS_PER_WINDOW || ipCount >= MAX_REQUESTS_PER_WINDOW * 5) {
      throw new HttpException('Please wait before requesting another recovery email.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const user = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { id: true, email: true },
    });

    const token = user ? randomBytes(32).toString('base64url') : null;
    const challenge = await this.prisma.passwordRecoveryChallenge.create({
      data: {
        userId: user?.id ?? null,
        identifierHash,
        requestIpHash,
        channel: 'EMAIL',
        tokenHash: token ? this.hash(token) : null,
        deliveryStatus: user ? 'PENDING' : 'NOT_APPLICABLE',
        expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS),
      },
      select: { id: true },
    });

    if (user?.email && token) {
      try {
        await this.sendRecoveryEmail(user.email, token);
        await this.prisma.passwordRecoveryChallenge.update({
          where: { id: challenge.id },
          data: { deliveryStatus: 'SENT' },
        });
      } catch {
        await this.prisma.passwordRecoveryChallenge.update({
          where: { id: challenge.id },
          data: { deliveryStatus: 'FAILED' },
        });
      }
    }

    await this.audit.create({
      actorId: user?.id ?? null,
      action: 'PASSWORD_RECOVERY_REQUESTED',
      resourceType: 'USER',
      resourceId: user?.id ?? null,
      description: 'A password recovery request was received.',
      metadata: { channel: 'EMAIL', deliveryConfigured: Boolean(this.config.get<string>('SMTP_HOST')) },
      ipAddress: ipAddress ?? null,
      userAgent: userAgent ?? null,
    });

    return GENERIC_RESPONSE;
  }

  async reset(tokenInput: string, newPassword: string, ipAddress?: string, userAgent?: string) {
    const token = String(tokenInput ?? '').trim();
    if (!token || token.length > 256) {
      throw new BadRequestException('The recovery link is invalid or expired.');
    }

    const passwordPolicy = this.registry.validateField('userPassword', newPassword);
    if (!passwordPolicy.valid) {
      throw new BadRequestException(passwordPolicy.errors.join(' '));
    }

    const tokenHash = this.hash(token);
    const now = new Date();
    const challenge = await this.prisma.passwordRecoveryChallenge.findFirst({
      where: {
        tokenHash,
        consumedAt: null,
        expiresAt: { gt: now },
        failedAttempts: { lt: MAX_FAILED_ATTEMPTS },
      },
      select: { id: true, userId: true },
    });

    if (!challenge?.userId) {
      await this.prisma.passwordRecoveryChallenge.updateMany({
        where: { tokenHash, consumedAt: null },
        data: { failedAttempts: { increment: 1 } },
      });
      throw new BadRequestException('The recovery link is invalid or expired.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordRecoveryChallenge.updateMany({
        where: {
          id: challenge.id,
          consumedAt: null,
          expiresAt: { gt: now },
          failedAttempts: { lt: MAX_FAILED_ATTEMPTS },
        },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) {
        throw new BadRequestException('The recovery link is invalid or expired.');
      }

      await tx.user.update({
        where: { id: challenge.userId! },
        data: { passwordHash, refreshTokenHash: null, failedLoginCount: 0, lockedUntil: null },
      });
      await tx.authSession.updateMany({
        where: { userId: challenge.userId!, revokedAt: null },
        data: { revokedAt: now },
      });
      await this.audit.createInTransaction(tx, {
        actorId: challenge.userId,
        action: 'PASSWORD_RECOVERED',
        resourceType: 'USER',
        resourceId: challenge.userId,
        description: 'Account password was reset using a recovery challenge.',
        metadata: { allSessionsRevoked: true },
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return { message: 'Your password has been reset. Sign in with your new password.' };
  }

  private hash(value: string) {
    const pepper = this.config.get<string>('PASSWORD_RECOVERY_PEPPER')
      ?? this.config.getOrThrow<string>('JWT_SECRET');
    return createHash('sha256').update(pepper).update(':').update(value).digest('hex');
  }

  private async sendRecoveryEmail(email: string, token: string) {
    const host = this.config.get<string>('SMTP_HOST');
    const from = this.config.get<string>('EMAIL_FROM');
    if (!host || !from) {
      throw new Error('SMTP delivery is not configured.');
    }

    const port = Number(this.config.get<string>('SMTP_PORT') ?? 587);
    const secure = this.config.get<string>('SMTP_SECURE') === 'true';
    const transport = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: this.config.get<string>('SMTP_USER')
        ? { user: this.config.get<string>('SMTP_USER'), pass: this.config.get<string>('SMTP_PASSWORD') }
        : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    const baseUrl = this.config.get<string>('APP_BASE_URL') ?? 'http://localhost:4000';
    const resetUrl = new URL('/reset-password', baseUrl);
    resetUrl.searchParams.set('token', token);

    try {
      await transport.sendMail({
        from,
        to: email,
        subject: 'Reset your KrishiKendram password',
        text: 'Use this secure link to reset your KrishiKendram password. It expires in 20 minutes:\\n'
          + resetUrl.toString()
          + '\\n\\nIf you did not request this, you can ignore this email.',
        html: '<p>A password reset was requested for your KrishiKendram account.</p><p><a href="'
          + resetUrl.toString()
          + '">Reset password</a></p><p>This link expires in 20 minutes. If you did not request this, ignore this email.</p>',
      });
    } finally {
      transport.close();
    }
  }
}
