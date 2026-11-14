import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { AuthorizationService } from '../platform/authorization/authorization.service';
import { AuthorizationAction } from '../platform/authorization/authorization.types';
import { RegistryService } from '../platform/registry/registry.service';
import { ResourceRelationshipService } from '../platform/relationships/relationship.service';
import { AuditService } from '../platform/audit/audit.service';
import { CreateLivestockDto } from './dto/create-livestock.dto';
import { UpdateLivestockDto } from './dto/update-livestock.dto';

@Injectable()
export class LivestockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly registry: RegistryService,
    private readonly relationships: ResourceRelationshipService,
    private readonly audit: AuditService,
  ) {}

  private async context(id: string, includeArchived = false) {
    const item = await this.prisma.livestock.findFirst({
      where: { id, ...(includeArchived ? {} : { deletedAt: null }) },
      select: {
        id: true,
        farmId: true,
        deletedAt: true,
        farm: { select: { id: true, ownerId: true } },
      },
    });
    if (!item) throw new NotFoundException('Livestock not found.');
    return item;
  }

  private async owner(id: string, fallback: string) {
    const relationship = await this.prisma.resourceRelationship.findFirst({
      where: {
        resourceType: 'livestock',
        resourceId: id,
        relationshipType: 'OWNER',
        endedAt: null,
      },
      orderBy: [{ validFrom: 'desc' }, { id: 'desc' }],
      select: { userId: true },
    });
    return relationship?.userId ?? fallback;
  }

  private validate(
    input: Partial<CreateLivestockDto | UpdateLivestockDto>,
    partial = false,
  ) {
    const fields = Object.fromEntries(
      Object.entries(input).filter(([field]) => field !== 'farmId'),
    );
    if (partial && !Object.values(fields).some((value) => value !== undefined)) {
      throw new BadRequestException('At least one livestock field must be provided.');
    }
    const candidate = partial
      ? fields
      : {
          ...fields,
          count: fields.count ?? 1,
          status: fields.status ?? 'ACTIVE',
        };
    const result = this.registry.validateResourceObject('livestock', candidate, { partial });
    if (!result.valid) {
      throw new BadRequestException({
        message: 'Invalid livestock fields.',
        errors: result.errors,
      });
    }
    return result.value;
  }

  private async assert(
    userId: string,
    role: UserRole,
    action: AuthorizationAction,
    item: { id: string; farmId: string; farm: { ownerId: string } },
  ) {
    await this.authorization.assertCan({
      user: { userId, role },
      module: 'livestock',
      resource: 'livestock',
      action,
      resourceId: item.id,
      farmId: item.farmId,
      ownerId: await this.owner(item.id, item.farm.ownerId),
    });
  }
  async create(
    userId: string,
    role: UserRole,
    dto: CreateLivestockDto,
    tx?: Prisma.TransactionClient,
  ) {
    const farm = await this.prisma.farm.findUnique({
      where: { id: dto.farmId },
      select: { id: true, ownerId: true },
    });
    if (!farm) throw new NotFoundException('Farm not found.');

    await this.authorization.assertCan({
      user: { userId, role },
      module: 'livestock',
      resource: 'livestock',
      action: AuthorizationAction.CREATE,
      farmId: farm.id,
      ownerId: farm.ownerId,
    });

    const data = this.validate(dto);
    delete data.farmId;
    const createInTransaction = async (client: Prisma.TransactionClient) => {
      const livestock = await client.livestock.create({
        data: {
          farmId: farm.id,
          ...(data as any),
          acquiredAt: dto.acquiredAt ? new Date(dto.acquiredAt) : undefined,
        },
      });
      await this.relationships.createOwnerRelationship(
        client, 'livestock', livestock.id, farm.ownerId, livestock.createdAt,
      );
      await this.audit.createInTransaction(client, {
        actorId: userId,
        action: 'CREATE',
        resourceType: 'livestock',
        resourceId: livestock.id,
        description: 'Livestock created.',
      });
      return livestock;
    };

    return tx ? createInTransaction(tx) : this.prisma.$transaction(createInTransaction);
  }

  async findMine(userId: string, role: UserRole) {
    await this.authorization.assertCan({
      user: { userId, role },
      module: 'livestock',
      resource: 'livestock',
      action: AuthorizationAction.READ,
      ownerId: userId,
    });
    // A livestock record can be transferred independently of its farm. Include
    // resources whose active temporal OWNER relationship belongs to this user,
    // even when the underlying farm still has a different owner.
    const ownedRelationships = await this.prisma.resourceRelationship.findMany({
      where: {
        resourceType: 'livestock',
        relationshipType: 'OWNER',
        userId,
        endedAt: null,
      },
      select: { resourceId: true },
    });
    const relationshipOwnedIds = ownedRelationships.map((item: { resourceId: string }) => item.resourceId);

    return this.prisma.livestock.findMany({
      where: {
        deletedAt: null,
        OR: [
          { farm: { ownerId: userId } },
          { id: { in: relationshipOwnedIds } },
        ],
      },
      include: { farm: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, role: UserRole, id: string) {
    const item = await this.context(id);
    await this.assert(userId, role, AuthorizationAction.READ, item);
    return this.prisma.livestock.findFirst({
      where: { id, deletedAt: null },
      include: { farm: true },
    });
  }
  async relationshipHistory(userId: string, role: UserRole, id: string) {
    const item = await this.context(id);
    await this.assert(userId, role, AuthorizationAction.READ, item);
    return this.relationships.listResourceRelationshipHistory('livestock', id);
  }

  async update(
    userId: string,
    role: UserRole,
    id: string,
    dto: UpdateLivestockDto,
    transaction?: Prisma.TransactionClient,
  ) {
    const item = await this.context(id);
    await this.assert(userId, role, AuthorizationAction.UPDATE, item);

    const data = this.validate(dto, true);
    delete data.farmId;
    delete data.acquiredAt;
    const performUpdate = async (tx: Prisma.TransactionClient) => {
      const updated = await tx.livestock.update({
        where: { id },
        data: {
          ...(data as any),
          ...(dto.acquiredAt !== undefined
            ? { acquiredAt: new Date(dto.acquiredAt) }
            : {}),
        },
      });
      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'UPDATE',
        resourceType: 'livestock',
        resourceId: id,
        description: 'Livestock updated.',
      });
      return updated;
    };
    return transaction ? performUpdate(transaction) : this.prisma.$transaction(performUpdate);
  }

  async archive(userId: string, role: UserRole, id: string) {
    const item = await this.context(id);
    await this.assert(userId, role, AuthorizationAction.DELETE, item);

    return this.prisma.$transaction(async (tx) => {
      const endedAt = new Date();
      await this.relationships.terminateResourceRelationships(
        tx, 'livestock', id, endedAt, 'Livestock archived',
      );
      const archived = await tx.livestock.update({
        where: { id },
        data: { deletedAt: endedAt },
      });
      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'DELETE',
        resourceType: 'livestock',
        resourceId: id,
        description: 'Livestock archived.',
      });
      return archived;
    });
  }

  async restore(userId: string, role: UserRole, id: string) {
    const item = await this.context(id, true);
    if (!item.deletedAt) throw new BadRequestException('Livestock is already active.');

    const ownerId = await this.owner(id, item.farm.ownerId);
    await this.authorization.assertCan({
      user: { userId, role },
      module: 'livestock',
      resource: 'livestock',
      action: AuthorizationAction.RESTORE,
      resourceId: id,
      farmId: item.farmId,
      ownerId,
    });

    return this.prisma.$transaction(async (tx) => {
      const restored = await tx.livestock.update({
        where: { id },
        data: { deletedAt: null },
      });
      await this.relationships.createOwnerRelationship(
        tx, 'livestock', id, ownerId, new Date(),
      );
      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'RESTORE',
        resourceType: 'livestock',
        resourceId: id,
        description: 'Livestock restored.',
      });
      return restored;
    });
  }
}
