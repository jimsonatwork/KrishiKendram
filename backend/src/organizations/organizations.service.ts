import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OrganizationInvitationStatus,
  OrganizationMembershipStatus,
  OrganizationRole,
  OrganizationStatus,
  Prisma,
} from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../platform/audit/audit.service';
import {
  CreateOrganizationDto,
  InviteOrganizationMemberDto,
  UpdateOrganizationDto,
} from './dto/organization.dto';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async create(userId: string, dto: CreateOrganizationDto, ipAddress?: string) {
    const name = dto.name.trim();
    const baseSlug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'organization';
    const slug = baseSlug + '-' + randomBytes(3).toString('hex');

    return this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name,
          slug,
          description: dto.description?.trim() || null,
          type: dto.type?.trim().toUpperCase() || 'GENERAL',
          ownerId: userId,
        },
      });
      await tx.organizationMembership.create({
        data: {
          organizationId: organization.id,
          userId,
          role: OrganizationRole.OWNER,
          status: OrganizationMembershipStatus.ACTIVE,
        },
      });
      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'ORGANIZATION_CREATED',
        resourceType: 'ORGANIZATION',
        resourceId: organization.id,
        description: 'An organization was created and its creator assigned as owner.',
        metadata: { slug: organization.slug, type: organization.type },
        ipAddress: ipAddress ?? null,
      });
      return organization;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async listMine(userId: string) {
    return this.prisma.organizationMembership.findMany({
      where: {
        userId,
        status: OrganizationMembershipStatus.ACTIVE,
        organization: { status: OrganizationStatus.ACTIVE },
      },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            type: true,
            status: true,
            ownerId: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });
  }

  async get(userId: string, organizationId: string) {
    await this.requireMembership(userId, organizationId);
    return this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        memberships: {
          where: { status: OrganizationMembershipStatus.ACTIVE },
          include: {
            user: { select: { id: true, memberId: true, name: true, role: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });
  }

  async update(userId: string, organizationId: string, dto: UpdateOrganizationDto, ipAddress?: string) {
    const actor = await this.requireMembership(userId, organizationId);
    if (actor.role !== OrganizationRole.OWNER) {
      throw new ForbiddenException('Only the organization owner can update organization details.');
    }

    const updated = await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
      },
    });
    await this.audit.create({
      actorId: userId,
      action: 'ORGANIZATION_UPDATED',
      resourceType: 'ORGANIZATION',
      resourceId: organizationId,
      description: 'Organization details were updated.',
      metadata: { changedFields: Object.keys(dto) },
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async invite(
    userId: string,
    organizationId: string,
    dto: InviteOrganizationMemberDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const actor = await this.requireManager(userId, organizationId);
    const email = dto.email.trim().toLowerCase();
    if (dto.role === OrganizationRole.OWNER) {
      throw new BadRequestException('Ownership can only be transferred to an existing member.');
    }
    if (dto.role === OrganizationRole.ADMIN && actor.role !== OrganizationRole.OWNER) {
      throw new ForbiddenException('Only the owner can invite an organization administrator.');
    }

    const existingUser = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { id: true },
    });
    if (existingUser) {
      const existingMembership = await this.prisma.organizationMembership.findUnique({
        where: { organizationId_userId: { organizationId, userId: existingUser.id } },
        select: { status: true },
      });
      if (existingMembership?.status === OrganizationMembershipStatus.ACTIVE) {
        throw new ConflictException('This user is already an active organization member.');
      }
      if (existingMembership?.status === OrganizationMembershipStatus.SUSPENDED) {
        throw new ConflictException('A suspended member must be reinstated by an organization administrator.');
      }
    }

    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS);
    const invitation = await this.prisma.$transaction(async (tx) => {
      await tx.organizationInvitation.updateMany({
        where: {
          organizationId,
          email,
          status: OrganizationInvitationStatus.PENDING,
        },
        data: {
          status: OrganizationInvitationStatus.REVOKED,
          revokedAt: now,
        },
      });
      const created = await tx.organizationInvitation.create({
        data: {
          organizationId,
          email,
          role: dto.role,
          tokenHash: this.hash(token),
          status: OrganizationInvitationStatus.PENDING,
          deliveryStatus: 'LINK_READY',
          invitedById: userId,
          expiresAt,
        },
      });
      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'ORGANIZATION_INVITATION_CREATED',
        resourceType: 'ORGANIZATION',
        resourceId: organizationId,
        description: 'An organization invitation was created.',
        metadata: { invitationId: created.id, email, role: dto.role, expiresAt: expiresAt.toISOString() },
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const inviteUrl = new URL('/app/organizations/accept', this.config.get<string>('APP_BASE_URL') ?? 'http://localhost:4000');
    inviteUrl.searchParams.set('token', token);
    let deliveryStatus = 'LINK_READY';
    if (this.config.get<string>('SMTP_HOST') && this.config.get<string>('EMAIL_FROM')) {
      try {
        await this.sendInvitationEmail(email, inviteUrl.toString());
        deliveryStatus = 'SENT';
      } catch {
        deliveryStatus = 'FAILED';
      }
      await this.prisma.organizationInvitation.update({
        where: { id: invitation.id },
        data: { deliveryStatus },
      });
    }

    return {
      id: invitation.id,
      email,
      role: invitation.role,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      deliveryStatus,
      inviteLink: inviteUrl.toString(),
    };
  }

  async listInvitations(userId: string, organizationId: string) {
    await this.requireManager(userId, organizationId);
    const now = new Date();
    await this.prisma.organizationInvitation.updateMany({
      where: {
        organizationId,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: { lte: now },
      },
      data: { status: OrganizationInvitationStatus.EXPIRED },
    });
    return this.prisma.organizationInvitation.findMany({
      where: { organizationId, status: OrganizationInvitationStatus.PENDING, expiresAt: { gt: now } },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        deliveryStatus: true,
        expiresAt: true,
        createdAt: true,
        invitedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async acceptInvitation(userId: string, tokenInput: string, ipAddress?: string, userAgent?: string) {
    const token = String(tokenInput ?? '').trim();
    if (token.length < 20 || token.length > 256) {
      throw new BadRequestException('The invitation link is invalid or expired.');
    }
    const tokenHash = this.hash(token);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });
    if (!user?.email) {
      throw new BadRequestException('Add an email address to your account before accepting an invitation.');
    }

    const now = new Date();
    const invitation = await this.prisma.organizationInvitation.findFirst({
      where: {
        tokenHash,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: { gt: now },
        organization: { status: OrganizationStatus.ACTIVE },
      },
    });
    if (!invitation) {
      await this.prisma.organizationInvitation.updateMany({
        where: { tokenHash, status: OrganizationInvitationStatus.PENDING, expiresAt: { lte: now } },
        data: { status: OrganizationInvitationStatus.EXPIRED },
      });
      throw new BadRequestException('The invitation link is invalid or expired.');
    }
    if (user.email.trim().toLowerCase() !== invitation.email) {
      throw new ForbiddenException('This invitation was sent to a different email address.');
    }

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.organizationInvitation.updateMany({
        where: {
          id: invitation.id,
          status: OrganizationInvitationStatus.PENDING,
          expiresAt: { gt: now },
        },
        data: {
          status: OrganizationInvitationStatus.ACCEPTED,
          acceptedAt: now,
          acceptedById: userId,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('This invitation has already been used or revoked.');
      }

      const existing = await tx.organizationMembership.findUnique({
        where: {
          organizationId_userId: {
            organizationId: invitation.organizationId,
            userId,
          },
        },
      });
      if (existing?.status === OrganizationMembershipStatus.ACTIVE) {
        throw new ConflictException('You are already an active member of this organization.');
      }
      if (existing?.status === OrganizationMembershipStatus.SUSPENDED) {
        throw new ForbiddenException('A suspended organization membership cannot be reactivated by accepting an invitation.');
      }

      const membership = existing
        ? await tx.organizationMembership.update({
            where: { id: existing.id },
            data: {
              role: invitation.role,
              status: OrganizationMembershipStatus.ACTIVE,
              invitedById: invitation.invitedById,
              joinedAt: now,
            },
          })
        : await tx.organizationMembership.create({
            data: {
              organizationId: invitation.organizationId,
              userId,
              role: invitation.role,
              status: OrganizationMembershipStatus.ACTIVE,
              invitedById: invitation.invitedById,
              joinedAt: now,
            },
          });

      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'ORGANIZATION_INVITATION_ACCEPTED',
        resourceType: 'ORGANIZATION',
        resourceId: invitation.organizationId,
        description: 'An organization invitation was accepted.',
        metadata: { invitationId: invitation.id, role: invitation.role },
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      });
      return membership;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async revokeInvitation(userId: string, organizationId: string, invitationId: string, ipAddress?: string) {
    await this.requireManager(userId, organizationId);
    const invitation = await this.prisma.organizationInvitation.findFirst({
      where: { id: invitationId, organizationId, status: OrganizationInvitationStatus.PENDING },
      select: { id: true },
    });
    if (!invitation) throw new NotFoundException('Pending organization invitation not found.');

    await this.prisma.organizationInvitation.update({
      where: { id: invitationId },
      data: { status: OrganizationInvitationStatus.REVOKED, revokedAt: new Date() },
    });
    await this.audit.create({
      actorId: userId,
      action: 'ORGANIZATION_INVITATION_REVOKED',
      resourceType: 'ORGANIZATION',
      resourceId: organizationId,
      description: 'An organization invitation was revoked.',
      metadata: { invitationId },
      ipAddress: ipAddress ?? null,
    });
    return { id: invitationId, status: OrganizationInvitationStatus.REVOKED };
  }

  async updateMemberRole(userId: string, organizationId: string, targetUserId: string, role: OrganizationRole, ipAddress?: string) {
    const actor = await this.requireManager(userId, organizationId);
    if (role === OrganizationRole.OWNER) {
      throw new BadRequestException('Use ownership transfer to assign the owner role.');
    }
    if (role === OrganizationRole.ADMIN && actor.role !== OrganizationRole.OWNER) {
      throw new ForbiddenException('Only the owner can assign the administrator role.');
    }
    const target = await this.prisma.organizationMembership.findUnique({
      where: { organizationId_userId: { organizationId, userId: targetUserId } },
    });
    if (!target || target.status !== OrganizationMembershipStatus.ACTIVE) {
      throw new NotFoundException('Active organization member not found.');
    }
    if (target.role === OrganizationRole.OWNER) {
      throw new ForbiddenException('Transfer ownership before changing the owner role.');
    }
    if (actor.role === OrganizationRole.ADMIN && target.role === OrganizationRole.ADMIN) {
      throw new ForbiddenException('An administrator cannot change another administrator.');
    }

    const updated = await this.prisma.organizationMembership.update({
      where: { id: target.id },
      data: { role },
    });
    await this.audit.create({
      actorId: userId,
      action: 'ORGANIZATION_MEMBER_ROLE_CHANGED',
      resourceType: 'ORGANIZATION',
      resourceId: organizationId,
      description: 'An organization member role was changed.',
      metadata: { targetUserId, previousRole: target.role, role },
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async removeMember(userId: string, organizationId: string, targetUserId: string, ipAddress?: string) {
    const actor = await this.requireManager(userId, organizationId);
    if (targetUserId === userId) {
      throw new BadRequestException('Use the leave-organization action to remove yourself.');
    }
    const target = await this.prisma.organizationMembership.findUnique({
      where: { organizationId_userId: { organizationId, userId: targetUserId } },
    });
    if (!target || target.status !== OrganizationMembershipStatus.ACTIVE) {
      throw new NotFoundException('Active organization member not found.');
    }
    if (target.role === OrganizationRole.OWNER) {
      throw new ForbiddenException('The organization owner cannot be removed.');
    }
    if (actor.role === OrganizationRole.ADMIN && target.role === OrganizationRole.ADMIN) {
      throw new ForbiddenException('An administrator cannot remove another administrator.');
    }

    const updated = await this.prisma.organizationMembership.update({
      where: { id: target.id },
      data: { status: OrganizationMembershipStatus.REMOVED },
    });
    await this.audit.create({
      actorId: userId,
      action: 'ORGANIZATION_MEMBER_REMOVED',
      resourceType: 'ORGANIZATION',
      resourceId: organizationId,
      description: 'An organization member was removed without deleting membership history.',
      metadata: { targetUserId, previousRole: target.role },
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async leave(userId: string, organizationId: string, ipAddress?: string) {
    const membership = await this.requireMembership(userId, organizationId);
    if (membership.role === OrganizationRole.OWNER) {
      throw new BadRequestException('Transfer ownership before leaving the organization.');
    }
    const updated = await this.prisma.organizationMembership.update({
      where: { id: membership.id },
      data: { status: OrganizationMembershipStatus.LEFT },
    });
    await this.audit.create({
      actorId: userId,
      action: 'ORGANIZATION_MEMBER_LEFT',
      resourceType: 'ORGANIZATION',
      resourceId: organizationId,
      description: 'A member left the organization; membership history was retained.',
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async transferOwnership(userId: string, organizationId: string, targetUserId: string, ipAddress?: string) {
    const actor = await this.requireMembership(userId, organizationId);
    if (actor.role !== OrganizationRole.OWNER) {
      throw new ForbiddenException('Only the current owner can transfer organization ownership.');
    }
    if (targetUserId === userId) throw new BadRequestException('The selected member is already the owner.');

    const target = await this.prisma.organizationMembership.findUnique({
      where: { organizationId_userId: { organizationId, userId: targetUserId } },
    });
    if (!target || target.status !== OrganizationMembershipStatus.ACTIVE) {
      throw new NotFoundException('The new owner must already be an active organization member.');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: { ownerId: targetUserId },
      });
      await tx.organizationMembership.update({
        where: { id: actor.id },
        data: { role: OrganizationRole.ADMIN },
      });
      const newOwner = await tx.organizationMembership.update({
        where: { id: target.id },
        data: { role: OrganizationRole.OWNER },
      });
      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'ORGANIZATION_OWNERSHIP_TRANSFERRED',
        resourceType: 'ORGANIZATION',
        resourceId: organizationId,
        description: 'Organization ownership was transferred to an existing active member.',
        metadata: { previousOwnerId: userId, newOwnerId: targetUserId },
        ipAddress: ipAddress ?? null,
      });
      return newOwner;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  private async requireMembership(userId: string, organizationId: string) {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        organizationId,
        userId,
        status: OrganizationMembershipStatus.ACTIVE,
        organization: { status: OrganizationStatus.ACTIVE },
      },
      include: { organization: true },
    });
    if (!membership) throw new ForbiddenException('Active organization membership is required.');
    return membership;
  }

  private async requireManager(userId: string, organizationId: string) {
    const membership = await this.requireMembership(userId, organizationId);
    if (membership.role !== OrganizationRole.OWNER && membership.role !== OrganizationRole.ADMIN) {
      throw new ForbiddenException('Organization owner or administrator access is required.');
    }
    return membership;
  }

  private hash(token: string) {
    const pepper = this.config.get<string>('PASSWORD_RECOVERY_PEPPER')
      ?? this.config.getOrThrow<string>('JWT_SECRET');
    return createHash('sha256').update(pepper).update(':').update(token).digest('hex');
  }

  private async sendInvitationEmail(email: string, inviteUrl: string) {
    const host = this.config.get<string>('SMTP_HOST');
    const from = this.config.get<string>('EMAIL_FROM');
    if (!host || !from) throw new Error('SMTP delivery is not configured.');
    const transport = nodemailer.createTransport({
      host,
      port: Number(this.config.get<string>('SMTP_PORT') ?? 587),
      secure: this.config.get<string>('SMTP_SECURE') === 'true',
      auth: this.config.get<string>('SMTP_USER')
        ? { user: this.config.get<string>('SMTP_USER'), pass: this.config.get<string>('SMTP_PASSWORD') }
        : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    try {
      await transport.sendMail({
        from,
        to: email,
        subject: 'You are invited to join a KrishiKendram organization',
        text: 'Use this invitation link to join the organization. The link expires in seven days:\n' + inviteUrl,
        html: '<p>You have been invited to join a KrishiKendram organization.</p><p><a href="' + inviteUrl + '">Accept invitation</a></p><p>This link expires in seven days.</p>',
      });
    } finally {
      transport.close();
    }
  }
}
