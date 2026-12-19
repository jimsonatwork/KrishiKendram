import { ConflictException, ForbiddenException } from '@nestjs/common';
import {
  OrganizationMembershipStatus,
  OrganizationRole,
} from '@prisma/client';
import { OrganizationsService } from './organizations.service';

describe('OrganizationsService', () => {
  const prisma: any = {
    organization: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    organizationMembership: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    organizationInvitation: {
      updateMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const config: any = {
    get: jest.fn(() => undefined),
    getOrThrow: jest.fn(() => 'test-pepper'),
  };
  const audit: any = {
    create: jest.fn(),
    createInTransaction: jest.fn(),
  };
  let service: OrganizationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback: (tx: any) => Promise<unknown>) => callback(prisma));
    prisma.organization.create.mockResolvedValue({
      id: 'org-1', name: 'Farm Collective', slug: 'farm-collective-abc123',
      ownerId: 'owner-1', status: 'ACTIVE',
    });
    prisma.organizationMembership.create.mockResolvedValue({ id: 'membership-owner' });
    prisma.organizationMembership.findFirst.mockResolvedValue({
      id: 'membership-owner', organizationId: 'org-1', userId: 'owner-1',
      role: OrganizationRole.OWNER, status: OrganizationMembershipStatus.ACTIVE,
      organization: { id: 'org-1', status: 'ACTIVE' },
    });
    prisma.organizationMembership.findUnique.mockResolvedValue(null);
    prisma.organizationMembership.update.mockResolvedValue({ id: 'membership-1' });
    prisma.organizationInvitation.updateMany.mockResolvedValue({ count: 0 });
    prisma.organizationInvitation.create.mockResolvedValue({
      id: 'invitation-1', email: 'member@example.com', role: OrganizationRole.MEMBER,
      status: 'PENDING', expiresAt: new Date('2026-11-22T00:00:00.000Z'),
    });
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue({ id: 'member-1', email: 'member@example.com' });
    audit.create.mockResolvedValue({});
    audit.createInTransaction.mockResolvedValue({});
    service = new OrganizationsService(prisma, config, audit);
  });

  it('creates an organization and owner membership atomically', async () => {
    const result = await service.create('owner-1', { name: 'Farm Collective' });
    expect(result.id).toBe('org-1');
    expect(prisma.organizationMembership.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org-1',
        userId: 'owner-1',
        role: OrganizationRole.OWNER,
        status: OrganizationMembershipStatus.ACTIVE,
      }),
    });
    expect(audit.createInTransaction).toHaveBeenCalled();
  });

  it('does not allow a regular member to invite other members', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValueOnce({
      id: 'member-row', role: OrganizationRole.MEMBER,
      status: OrganizationMembershipStatus.ACTIVE,
      organization: { status: 'ACTIVE' },
    });
    await expect(service.invite('member-1', 'org-1', {
      email: 'new@example.com', role: OrganizationRole.MEMBER,
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organizationInvitation.create).not.toHaveBeenCalled();
  });

  it('does not allow invitations to reactivate a suspended member', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'member-1' });
    prisma.organizationMembership.findUnique.mockResolvedValue({
      status: OrganizationMembershipStatus.SUSPENDED,
    });
    await expect(service.invite('owner-1', 'org-1', {
      email: 'member@example.com', role: OrganizationRole.MEMBER,
    })).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.organizationInvitation.create).not.toHaveBeenCalled();
  });

  it('creates a hashed, expiring invitation and returns a shareable link to the authorized inviter', async () => {
    const result = await service.invite('owner-1', 'org-1', {
      email: ' Member@Example.com ', role: OrganizationRole.MEMBER,
    });
    expect(result.email).toBe('member@example.com');
    expect(result.deliveryStatus).toBe('LINK_READY');
    expect(result.inviteLink).toContain('/app/organizations/accept?token=');
    const createArgs = prisma.organizationInvitation.create.mock.calls[0][0];
    expect(createArgs.data.tokenHash).not.toContain(result.inviteLink.split('token=')[1]);
    expect(createArgs.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(audit.createInTransaction).toHaveBeenCalled();
  });

  it('marks expired pending invitations as expired before listing them', async () => {
    prisma.organizationInvitation.findMany.mockResolvedValue([]);
    await service.listInvitations('owner-1', 'org-1');
    expect(prisma.organizationInvitation.updateMany).toHaveBeenCalledWith({
      where: {
        organizationId: 'org-1',
        status: 'PENDING',
        expiresAt: { lte: expect.any(Date) },
      },
      data: { status: 'EXPIRED' },
    });
  });

  it('requires the signed-in account email to match the invitation email', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'member-1', email: 'other@example.com' });
    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: 'invitation-1', organizationId: 'org-1', email: 'member@example.com',
      role: OrganizationRole.MEMBER, invitedById: 'owner-1',
    });
    await expect(service.acceptInvitation('member-1', 'a-valid-long-invitation-token-123456'))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('removes a member by status instead of deleting membership history', async () => {
    prisma.organizationMembership.findUnique.mockResolvedValue({
      id: 'member-row', role: OrganizationRole.MEMBER,
      status: OrganizationMembershipStatus.ACTIVE,
    });
    await service.removeMember('owner-1', 'org-1', 'member-1');
    expect(prisma.organizationMembership.update).toHaveBeenCalledWith({
      where: { id: 'member-row' },
      data: { status: OrganizationMembershipStatus.REMOVED },
    });
    expect(audit.create).toHaveBeenCalled();
  });

  it('transfers ownership while retaining the previous owner as administrator', async () => {
    prisma.organizationMembership.findUnique.mockResolvedValue({
      id: 'new-owner-row', role: OrganizationRole.MEMBER,
      status: OrganizationMembershipStatus.ACTIVE,
    });
    await service.transferOwnership('owner-1', 'org-1', 'member-1');
    expect(prisma.organization.update).toHaveBeenCalledWith({
      where: { id: 'org-1' }, data: { ownerId: 'member-1' },
    });
    expect(prisma.organizationMembership.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'membership-owner' }, data: { role: OrganizationRole.ADMIN },
    });
    expect(prisma.organizationMembership.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'new-owner-row' }, data: { role: OrganizationRole.OWNER },
    });
    expect(audit.createInTransaction).toHaveBeenCalled();
  });
});
