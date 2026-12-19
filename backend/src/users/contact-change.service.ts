import { BadRequestException, ConflictException, Injectable, ServiceUnavailableException, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, UserStatus } from '@prisma/client';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from 'node:crypto';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../platform/audit/audit.service';
import { RegistryService } from '../platform/registry/registry.service';

const TTL_MS = 15 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 3;
const MAX_FAILED_ATTEMPTS = 5;

@Injectable()
export class ContactChangeService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService, private readonly registry: RegistryService, private readonly audit: AuditService) {}

  async request(userId: string, channel: 'EMAIL' | 'MOBILE', input: string, ipAddress?: string) {
    const value = channel === 'EMAIL' ? String(input ?? '').trim().toLowerCase() : String(input ?? '').trim();
    const field = channel === 'EMAIL' ? 'email' : 'mobile';
    const validation = this.registry.validateField(field, value);
    if (!validation.valid) throw new BadRequestException(validation.errors.join(' '));
    const normalized = String(validation.value ?? value);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, mobile: true, status: true } });
    if (!user || user.status !== UserStatus.ACTIVE) throw new BadRequestException('An active account is required.');
    if ((channel === 'EMAIL' ? user.email : user.mobile) === normalized) throw new BadRequestException('The new contact must differ from the current contact.');
    const owner = await this.prisma.user.findFirst({ where: { [field]: normalized, NOT: { id: userId } }, select: { id: true } });
    if (owner) throw new ConflictException('That contact is already associated with another account.');
    const now = new Date();
    const ipHash = ipAddress ? this.hash(ipAddress) : null;
    const windowStart = new Date(now.getTime() - RATE_WINDOW_MS);
    const recentCount = await this.prisma.contactChangeChallenge.count({ where: { userId, channel, createdAt: { gte: windowStart } } });
    const recentIpCount = ipHash ? await this.prisma.contactChangeChallenge.count({ where: { requestIpHash: ipHash, createdAt: { gte: windowStart } } }) : 0;
    if (recentCount >= MAX_REQUESTS || recentIpCount >= MAX_REQUESTS * 5) throw new HttpException('Please wait before requesting another contact verification.', HttpStatus.TOO_MANY_REQUESTS);
    const token = String(randomInt(100000, 1000000));
    const challenge = await this.prisma.$transaction(async (tx) => {
      await tx.contactChangeChallenge.updateMany({ where: { userId, channel, consumedAt: null }, data: { consumedAt: now, deliveryStatus: 'SUPERSEDED' } });
      return tx.contactChangeChallenge.create({ data: { userId, channel, targetHash: this.hash(normalized), targetCiphertext: this.encrypt(normalized), tokenHash: this.hash(token), requestIpHash: ipHash, deliveryStatus: 'PENDING', expiresAt: new Date(now.getTime() + TTL_MS) }, select: { id: true } });
    });
    try {
      if (channel === 'EMAIL') await this.sendEmail(normalized, token);
      else await this.sendSms(normalized, token);
      await this.prisma.contactChangeChallenge.update({ where: { id: challenge.id }, data: { deliveryStatus: 'SENT' } });
    } catch {
      await this.prisma.contactChangeChallenge.update({ where: { id: challenge.id }, data: { deliveryStatus: 'FAILED', consumedAt: new Date() } });
      throw new ServiceUnavailableException('Contact verification delivery is not configured or is unavailable. Your current contact remains unchanged.');
    }
    await this.audit.create({ actorId: userId, action: 'USER_CONTACT_CHANGE_REQUESTED', resourceType: 'USER', resourceId: userId, description: 'A user requested verification of a new contact identifier.', metadata: { channel, challengeId: challenge.id, deliveryStatus: 'SENT' }, ipAddress: ipAddress ?? null });
    return { message: 'A verification challenge was sent to the new ' + channel.toLowerCase() + ' contact.', expiresAt: new Date(now.getTime() + TTL_MS) };
  }

  async confirm(userId: string, tokenInput: string, ipAddress?: string) {
    const token = String(tokenInput ?? '').trim();
    if (!token || token.length > 128) throw new BadRequestException('The verification challenge is invalid or expired.');
    const tokenHash = this.hash(token);
    const now = new Date();
    const candidate = await this.prisma.contactChangeChallenge.findFirst({ where: { userId, tokenHash, consumedAt: null, expiresAt: { gt: now }, failedAttempts: { lt: MAX_FAILED_ATTEMPTS }, deliveryStatus: 'SENT' }, select: { id: true, channel: true, targetHash: true, targetCiphertext: true } });
    if (!candidate) {
      await this.prisma.contactChangeChallenge.updateMany({ where: { userId, tokenHash, consumedAt: null }, data: { failedAttempts: { increment: 1 } } });
      throw new BadRequestException('The verification challenge is invalid or expired.');
    }
    const value = this.decrypt(candidate.targetCiphertext);
    const field = candidate.channel === 'EMAIL' ? 'email' : candidate.channel === 'MOBILE' ? 'mobile' : null;
    if (!field || this.hash(value) !== candidate.targetHash) throw new BadRequestException('The verification challenge is invalid or expired.');
    try {
      await this.prisma.$transaction(async (tx) => {
        const consumed = await tx.contactChangeChallenge.updateMany({ where: { id: candidate.id, userId, tokenHash, consumedAt: null, expiresAt: { gt: now }, failedAttempts: { lt: MAX_FAILED_ATTEMPTS }, deliveryStatus: 'SENT' }, data: { consumedAt: now } });
        if (consumed.count !== 1) throw new BadRequestException('The verification challenge is invalid or expired.');
        const duplicate = await tx.user.findFirst({ where: { [field]: value, NOT: { id: userId } }, select: { id: true } });
        if (duplicate) throw new ConflictException('That contact is already associated with another account.');
        const before = await tx.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, mobile: true, role: true, status: true, preferredLanguage: true, preferredInputMethod: true, profileCompletion: true, isVerified: true } });
        if (!before) throw new BadRequestException('The account is no longer available.');
        const after = await tx.user.update({ where: { id: userId }, data: { [field]: value }, select: { id: true, name: true, email: true, mobile: true, role: true, status: true, preferredLanguage: true, preferredInputMethod: true, profileCompletion: true, isVerified: true } });
        const latest = await tx.userHistory.findFirst({ where: { userId }, orderBy: { version: 'desc' }, select: { version: true } });
        await tx.userHistory.create({ data: { userId, version: (latest?.version ?? 0) + 1, actorId: userId, action: 'USER_CONTACT_VERIFIED_CHANGE', beforeData: before, afterData: after, changedFields: [field] } });
        await tx.contactChangeChallenge.updateMany({ where: { userId, channel: candidate.channel, id: { not: candidate.id }, consumedAt: null }, data: { consumedAt: now, deliveryStatus: 'SUPERSEDED' } });
        await this.audit.createInTransaction(tx, { actorId: userId, action: candidate.channel === 'EMAIL' ? 'USER_EMAIL_CHANGED' : 'USER_MOBILE_CHANGED', resourceType: 'USER', resourceId: userId, description: 'User verified and changed their ' + String(candidate.channel).toLowerCase() + ' contact identifier.', metadata: { channel: candidate.channel, challengeId: candidate.id }, ipAddress: ipAddress ?? null });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('That contact is already associated with another account.');
      throw error;
    }
    return { message: 'Your ' + String(candidate.channel).toLowerCase() + ' contact has been verified and updated.' };
  }

  private pepper() { return this.config.get<string>('CONTACT_CHANGE_PEPPER') ?? this.config.getOrThrow<string>('JWT_SECRET'); }
  private hash(value: string) { return createHash('sha256').update(this.pepper()).update(':').update(value).digest('hex'); }
  private encryptionKey() { return createHash('sha256').update('kk-contact-change:').update(this.pepper()).digest(); }
  private encrypt(value: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join(':');
  }
  private decrypt(value: string) {
    const parts = value.split(':');
    if (parts.length !== 4 || parts[0] !== 'v1') throw new BadRequestException('The verification challenge is invalid or expired.');
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(parts[1], 'base64url'));
    decipher.setAuthTag(Buffer.from(parts[2], 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(parts[3], 'base64url')), decipher.final()]).toString('utf8');
  }
  private async sendEmail(email: string, token: string) {
    const host = this.config.get<string>('SMTP_HOST');
    const from = this.config.get<string>('EMAIL_FROM');
    if (!host || !from) throw new Error('SMTP is not configured.');
    const transport = nodemailer.createTransport({ host, port: Number(this.config.get<string>('SMTP_PORT') ?? 587), secure: this.config.get<string>('SMTP_SECURE') === 'true', auth: this.config.get<string>('SMTP_USER') ? { user: this.config.get<string>('SMTP_USER'), pass: this.config.get<string>('SMTP_PASSWORD') } : undefined, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    try { await transport.sendMail({ from, to: email, subject: 'Verify your new KrishiKendram email', text: 'Your KrishiKendram verification code is ' + token + '. It expires in 15 minutes. If you did not request this change, ignore this message.', html: '<p>Your KrishiKendram verification code is:</p><p><strong>' + token + '</strong></p><p>This code expires in 15 minutes.</p>' }); }
    finally { transport.close(); }
  }
  private async sendSms(mobile: string, token: string) {
    const endpoint = this.config.get<string>('SMS_GATEWAY_URL');
    const bearer = this.config.get<string>('SMS_GATEWAY_TOKEN');
    if (!endpoint || !bearer) throw new Error('SMS gateway is not configured.');
    const url = new URL(endpoint);
    if (url.protocol !== 'https:') throw new Error('SMS gateway must use HTTPS.');
    const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + bearer }, body: JSON.stringify({ to: mobile, message: 'Your KrishiKendram verification code is ' + token + '. It expires in 15 minutes.' }), signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('SMS gateway rejected the request.');
  }
}
