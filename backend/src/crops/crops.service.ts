import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
  CropSeason,
  CropStatus,
  UserRole,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { RegistryService } from '../platform/registry/registry.service';
import { ResourceRelationshipService } from '../platform/relationships/relationship.service';
import { AuditService } from '../platform/audit/audit.service';
import { assertFarmActive } from '../farms/farm-asset-active.guard';

import {
  AuthorizationAction,
} from '../platform/authorization/authorization.types';
import {
  AuthorizationService,
} from '../platform/authorization/authorization.service';

import { CreateCropDto } from './dto/create-crop.dto';
import { UpdateCropDto } from './dto/update-crop.dto';
import { isCropStatusTransitionAllowed } from './crop-lifecycle.policy';

@Injectable()
export class CropsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly registry: RegistryService,
    private readonly relationships: ResourceRelationshipService,
    private readonly audit: AuditService,
  ) {}

  async create(
    userId: string,
    role: UserRole,
    dto: CreateCropDto,
    tx?: Prisma.TransactionClient,
  ) {
    return this.createCanonical(
      dto.farmId,
      {
        name: dto.name,
        variety: dto.variety,
        season: dto.season,
        status: dto.status,
        sowingDate: dto.sowingDate
          ? new Date(dto.sowingDate)
          : undefined,
        harvestDate: dto.harvestDate
          ? new Date(dto.harvestDate)
          : undefined,
        area: dto.area,
        unit: dto.unit,
        notes: dto.notes,
      },
      userId,
      role,
      {
        defaultSeason: dto.season,
        defaultStatus: undefined,
        defaultSowingDate: undefined,
        preventSameDayDuplicate: false,
        preserveNullDates: true,
      },
      tx,
    );
  }

  /*
   * Canonical internal Crop creation boundary for interpretation-driven
   * workflows such as AI Intake.
   *
   * Intake owns interpretation. CropsService owns Crop authorization,
   * Registry normalization, duplicate protection, defaults, and persistence.
   */
  async createFromIntake(
    farmId: string,
    input: {
      name: string;
      variety?: string;
      season?: CropSeason;
      status?: CropStatus;
      sowingDate?: Date;
      harvestDate?: Date;
      area?: number;
      unit?: string;
      notes?: string;
    },
    userId: string,
    role: UserRole,
  ) {
    return this.createCanonical(
      farmId,
      {
        name: input.name,
        variety: input.variety,
        season: input.season,
        status: input.status,
        sowingDate: input.sowingDate,
        harvestDate: input.harvestDate,
        area: input.area,
        unit: input.unit,
        notes: input.notes,
      },
      userId,
      role,
      {
        defaultSeason: CropSeason.UNKNOWN,
        defaultStatus: CropStatus.SOWN,
        defaultSowingDate: new Date(),
        preventSameDayDuplicate: true,
      },
    );
  }

  /**
   * Transaction-aware Crop mutation boundary for composite workflows such
   * as Intake. Authorization and interpretation remain outside the database
   * transaction; persistence is performed on the supplied transaction client.
   */
  async createFromIntakeInTransaction(
    tx: Prisma.TransactionClient,
    farmId: string,
    input: {
      name: string;
      variety?: string;
      season?: CropSeason;
      status?: CropStatus;
      sowingDate?: Date;
      sowingDateUnknown?: boolean;
      harvestDate?: Date;
      area?: number;
      unit?: string;
      notes?: string;
    },
    userId: string,
    role: UserRole,
  ) {
    return this.createCanonical(
      farmId,
      input,
      userId,
      role,
      {
        defaultSeason: CropSeason.UNKNOWN,
        defaultStatus: CropStatus.SOWN,
        defaultSowingDate: input.sowingDateUnknown ? undefined : new Date(),
        preserveNullDates: input.sowingDateUnknown === true,
        preventSameDayDuplicate: true,
      },
      tx,
    );
  }

  private async createCanonical(
    farmId: string,
    input: {
      name: string;
      variety?: string;
      season?: CropSeason;
      status?: CropStatus;
      sowingDate?: Date;
      harvestDate?: Date;
      area?: number;
      unit?: string;
      notes?: string;
    },
    userId: string,
    role: UserRole,
    options: {
      defaultSeason: CropSeason;
      defaultStatus?: CropStatus;
      defaultSowingDate?: Date;
      preventSameDayDuplicate: boolean;
      preserveNullDates?: boolean;
    },
    tx?: Prisma.TransactionClient,
  ) {
    /*
     * Retrieve only the minimum farm context required for authorization.
     * Protected farm fields must not be loaded before authorization.
     */
    const farm = await this.prisma.farm.findUnique({
      where: {
        id: farmId,
      },
      select: {
        id: true,
        ownerId: true,
        deletedAt: true,
      },
    });

    if (!farm || farm.deletedAt) {
      throw new NotFoundException('Farm not found.');
    }

    /*
     * Authorization must remain before Registry validation.
     * Validation must never become a resource-existence or data-disclosure
     * oracle for callers who are not authorized to access this farm.
     */
    await this.authorization.assertCan({
      user: {
        userId,
        role,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.CREATE,
      farmId: farm.id,
      ownerId: farm.ownerId,
    });

    const normalizedName = this.validateCropName(input.name);
    const normalizedSeason = this.validateCropField(
      'season',
      input.season ?? options.defaultSeason,
    );
    const requestedStatus = input.status ?? options.defaultStatus;
    const normalizedStatus = requestedStatus === undefined
      ? undefined
      : this.validateCropField('status', requestedStatus);
    const normalizedVariety = input.variety === undefined
      ? undefined
      : this.validateCropResourceField('variety', input.variety) as string;
    const requestedSowingDate = input.sowingDate ?? options.defaultSowingDate;
    const sowingDate = requestedSowingDate === undefined
      ? undefined
      : this.validateCropResourceField('sowingDate', requestedSowingDate) as Date;
    const harvestDate = input.harvestDate === undefined
      ? undefined
      : this.validateCropResourceField('harvestDate', input.harvestDate) as Date;
    const normalizedArea = input.area === undefined
      ? undefined
      : this.validateCropResourceField('area', input.area) as number;
    const normalizedUnit = input.unit === undefined
      ? undefined
      : this.validateCropResourceField('unit', input.unit) as string;
    const normalizedNotes = input.notes === undefined
      ? undefined
      : this.validateCropResourceField('notes', input.notes) as string;

    if (sowingDate && harvestDate && harvestDate < sowingDate) {
      throw new BadRequestException('Crop harvest date cannot be before its sowing date.');
    }

    if (tx) await assertFarmActive(tx, farmId);

    /*
     * Intake historically prevented duplicate same-day Crop creation.
     * Keep that rule inside the canonical Crop owner so it cannot be bypassed
     * by moving the workflow to another entry point.
     */
    if (
      options.preventSameDayDuplicate &&
      sowingDate
    ) {
      const startOfDay = new Date(
        sowingDate.getFullYear(),
        sowingDate.getMonth(),
        sowingDate.getDate(),
      );

      const startOfNextDay = new Date(
        sowingDate.getFullYear(),
        sowingDate.getMonth(),
        sowingDate.getDate() + 1,
      );

      const db = tx ?? this.prisma;

      const existingCrop =
        await db.crop.findFirst({
          where: {
            farmId: farm.id,
            deletedAt: null,
            name: {
              equals: normalizedName,
              mode: 'insensitive',
            },
            sowingDate: {
              gte: startOfDay,
              lt: startOfNextDay,
            },
          },
        });

      if (existingCrop) {
        return existingCrop;
      }
    }

    if (tx) {
      const crop = await tx.crop.create({
        data: {
          farmId: farm.id,
          name: normalizedName,
          variety: normalizedVariety,
          season: normalizedSeason,
          status: normalizedStatus,
          sowingDate:
            sowingDate ??
            (options.preserveNullDates ? null : undefined),
          harvestDate:
            harvestDate ??
            (options.preserveNullDates ? null : undefined),
          area: normalizedArea,
          unit: normalizedUnit,
          notes: normalizedNotes,
        },
      });

      await this.relationships.createOwnerRelationship(
        tx,
        'crop',
        crop.id,
        farm.ownerId,
        crop.createdAt,
      );

      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'CREATE',
        resourceType: 'crop',
        resourceId: crop.id,
        description: 'Crop created',
        metadata: { farmId: farm.id },
      });

      return crop;
    }

    return this.prisma.$transaction(async (transaction) => {
      await assertFarmActive(transaction, farmId);
      const crop = await transaction.crop.create({
        data: {
          farmId: farm.id,
          name: normalizedName,
          variety: normalizedVariety,
          season: normalizedSeason,
          status: normalizedStatus,
          sowingDate:
            sowingDate ??
            (options.preserveNullDates ? null : undefined),
          harvestDate:
            harvestDate ??
            (options.preserveNullDates ? null : undefined),
          area: normalizedArea,
          unit: normalizedUnit,
          notes: normalizedNotes,
        },
      });

      await this.relationships.createOwnerRelationship(
        transaction,
        'crop',
        crop.id,
        farm.ownerId,
        crop.createdAt,
      );

      await this.audit.createInTransaction(transaction, {
        actorId: userId,
        action: 'CREATE',
        resourceType: 'crop',
        resourceId: crop.id,
        description: 'Crop created',
        metadata: { farmId: farm.id },
      });

      return crop;
    });
  }

  async findMyCrops(
    userId: string,
    role: UserRole,
  ) {
    await this.authorization.assertCan({
      user: {
        userId,
        role,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.READ,
      ownerId: userId,
    });

    return this.prisma.crop.findMany({
      where: {
        deletedAt: null,
        farm: {
          ownerId: userId,
        },
      },
      include: {
        farm: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findMyArchivedCrops(
    userId: string,
    role: UserRole,
  ) {
    await this.authorization.assertCan({
      user: { userId, role },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.READ,
      ownerId: userId,
    });

    return this.prisma.crop.findMany({
      where: {
        deletedAt: { not: null },
        farm: { ownerId: userId },
      },
      include: { farm: true },
      orderBy: { deletedAt: 'desc' },
    });
  }

  private async getCurrentCropOwnerId(
    cropId: string,
    fallbackOwnerId: string,
  ): Promise<string> {
    const relationship = await this.prisma.resourceRelationship.findFirst({
      where: {
        resourceType: 'crop',
        resourceId: cropId,
        relationshipType: 'OWNER',
        endedAt: null,
      },
      orderBy: [{ validFrom: 'desc' }, { id: 'desc' }],
      select: { userId: true },
    });

    return relationship?.userId ?? fallbackOwnerId;
  }

  async getRelationshipHistory(
    userId: string,
    role: UserRole,
    cropId: string,
  ) {
    const cropContext = await this.prisma.crop.findFirst({
      where: {
        id: cropId,
        deletedAt: null,
      },
      select: {
        id: true,
        farmId: true,
        farm: {
          select: {
            id: true,
            ownerId: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!cropContext || cropContext.farm.deletedAt) {
      throw new NotFoundException('Crop not found.');
    }

    await this.authorization.assertCan({
      user: { userId, role },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.READ,
      resourceId: cropContext.id,
      farmId: cropContext.farmId,
      ownerId: await this.getCurrentCropOwnerId(
        cropContext.id,
        cropContext.farm.ownerId,
      ),
    });

    return this.relationships.listResourceRelationshipHistory(
      'crop',
      cropId,
    );
  }

  async findOne(
    userId: string,
    role: UserRole,
    cropId: string,
  ) {
    /*
     * First retrieve only the minimum resource context required to authorize
     * access. The protected crop payload must not be loaded until READ access
     * has been granted.
     */
    const cropContext = await this.prisma.crop.findFirst({
      where: {
        id: cropId,
        deletedAt: null,
      },
      select: {
        id: true,
        farmId: true,
        farm: {
          select: {
            id: true,
            ownerId: true,
          },
        },
      },
    });

    if (!cropContext) {
      throw new NotFoundException('Crop not found.');
    }

    await this.authorization.assertCan({
      user: {
        userId,
        role,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.READ,
      resourceId: cropContext.id,
      farmId: cropContext.farmId,
      ownerId: await this.getCurrentCropOwnerId(
        cropContext.id,
        cropContext.farm.ownerId,
      ),
    });

    /*
     * Preserve the existing response shape, but only retrieve the protected
     * crop payload after successful authorization.
     */
    const crop = await this.prisma.crop.findFirst({
      where: {
        id: cropId,
        deletedAt: null,
      },
      include: {
        farm: true,
      },
    });

    if (!crop) {
      throw new NotFoundException('Crop not found.');
    }

    return crop;
  }

  async update(
    userId: string,
    role: UserRole,
    cropId: string,
    dto: UpdateCropDto,
    transaction?: Prisma.TransactionClient,
  ) {
    /*
     * Load only the Crop/Farm context needed for authorization and lifecycle
     * transition validation; the protected Crop payload remains unloaded.
     */
    const cropContext = await this.prisma.crop.findFirst({
      where: {
        id: cropId,
        deletedAt: null,
      },
      select: {
        id: true,
        farmId: true,
        status: true,
        sowingDate: true,
        harvestDate: true,
        farm: {
          select: {
            id: true,
            ownerId: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!cropContext || cropContext.farm.deletedAt) {
      throw new NotFoundException('Crop not found.');
    }

    await this.authorization.assertCan({
      user: {
        userId,
        role,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.UPDATE,
      resourceId: cropContext.id,
      farmId: cropContext.farmId,
      ownerId: await this.getCurrentCropOwnerId(
        cropContext.id,
        cropContext.farm.ownerId,
      ),
    });

    if ((dto as UpdateCropDto & { farmId?: string }).farmId !== undefined) {
      throw new BadRequestException('A Crop cannot be moved to another farm through update.');
    }

    const nextSowingDate = dto.sowingDate
      ? this.validateCropResourceField('sowingDate', new Date(dto.sowingDate)) as Date
      : cropContext.sowingDate;
    const nextHarvestDate = dto.harvestDate
      ? this.validateCropResourceField('harvestDate', new Date(dto.harvestDate)) as Date
      : cropContext.harvestDate;
    if (nextSowingDate && nextHarvestDate && nextHarvestDate < nextSowingDate) {
      throw new BadRequestException('Crop harvest date cannot be before its sowing date.');
    }

    let updateData = {
      ...dto,
      variety: dto.variety === undefined
        ? undefined
        : this.validateCropResourceField('variety', dto.variety) as string,
      sowingDate: dto.sowingDate ? nextSowingDate : undefined,
      harvestDate: dto.harvestDate ? nextHarvestDate : undefined,
      area: dto.area === undefined
        ? undefined
        : this.validateCropResourceField('area', dto.area) as number,
      unit: dto.unit === undefined
        ? undefined
        : this.validateCropResourceField('unit', dto.unit) as string,
      notes: dto.notes === undefined
        ? undefined
        : this.validateCropResourceField('notes', dto.notes) as string,
    };

    if (dto.name !== undefined) {
      updateData = {
        ...updateData,
        name: this.validateCropName(dto.name),
      };
    }

    let statusTransition: { from: CropStatus; to: CropStatus } | undefined;
    if (dto.status !== undefined) {
      const statusResult = this.registry.validateResourceField(
        'crop',
        'status',
        dto.status,
      );
      if (!statusResult.valid) {
        throw new BadRequestException({
          message: 'Invalid crop status.',
          errors: statusResult.errors,
        });
      }

      const nextStatus = statusResult.value as CropStatus;
      if (!isCropStatusTransitionAllowed(cropContext.status, nextStatus)) {
        throw new BadRequestException(
          `Crop status cannot move from ${cropContext.status} to ${nextStatus}.`,
        );
      }

      updateData = { ...updateData, status: nextStatus };
      if (nextStatus !== cropContext.status) {
        statusTransition = { from: cropContext.status, to: nextStatus };
      }
    }

    const performUpdate = async (tx: Prisma.TransactionClient) => {
      await assertFarmActive(tx, cropContext.farmId);
      const updated = await tx.crop.update({
        where: {
          id: cropId,
        },
        data: updateData,
      });

      await this.audit.createInTransaction(tx, {
        actorId: userId,
        action: 'UPDATE',
        resourceType: 'crop',
        resourceId: cropId,
        description: statusTransition
          ? `Crop lifecycle advanced from ${statusTransition.from} to ${statusTransition.to}`
          : 'Crop updated',
        metadata: {
          fields: Object.keys(dto),
          ...(statusTransition ? { statusTransition } : {}),
        },
      });

      return updated;
    };
    return transaction ? performUpdate(transaction) : this.prisma.$transaction(performUpdate);
  }

  private validateCropField<T extends string>(
    field: 'season' | 'status',
    value: T,
  ): T {
    const result = this.registry.validateResourceField('crop', field, value);
    if (!result.valid) {
      throw new BadRequestException({
        message: `Invalid crop ${field}.`,
        errors: result.errors,
      });
    }
    return result.value as T;
  }

  private validateCropResourceField(fieldName: string, value: unknown): unknown {
    const result = this.registry.validateResourceField('crop', fieldName, value);
    if (!result.valid) {
      throw new BadRequestException({
        message: `Invalid crop ${fieldName}.`,
        errors: result.errors,
      });
    }
    return result.value;
  }

  private validateCropName(name: string): string {
    const result = this.registry.validateResourceField(
      'crop',
      'name',
      name,
    );

    if (!result.valid) {
      throw new BadRequestException({
        message: 'Invalid crop name.',
        errors: result.errors,
      });
    }

    return result.value as string;
  }

  async restore(
    userId: string,
    role: UserRole,
    cropId: string,
  ) {
    const cropContext = await this.prisma.crop.findFirst({
      where: { id: cropId, deletedAt: { not: null } },
      select: { id: true, farmId: true, farm: { select: { id: true, ownerId: true, deletedAt: true } } },
    });
    if (!cropContext || cropContext.farm.deletedAt) throw new NotFoundException('Archived crop not found.');

    const lastOwnerRelationship = await this.prisma.resourceRelationship.findFirst({
      where: {
        resourceType: 'crop',
        resourceId: cropContext.id,
        relationshipType: 'OWNER',
      },
      orderBy: [{ validFrom: 'desc' }, { id: 'desc' }],
      select: { userId: true },
    });
    const ownerId = lastOwnerRelationship?.userId ?? cropContext.farm.ownerId;

    await this.authorization.assertCan({
      user: { userId, role },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.RESTORE,
      resourceId: cropContext.id,
      farmId: cropContext.farmId,
      ownerId,
    });
    return this.prisma.$transaction(async (tx) => {
      await assertFarmActive(tx, cropContext.farmId);
      const crop = await tx.crop.update({ where: { id: cropId }, data: { deletedAt: null } });
      const restoredAt = new Date();
      await this.relationships.createOwnerRelationship(tx, 'crop', crop.id, ownerId, restoredAt);
      await this.audit.createInTransaction(tx, {
        actorId: userId, action: 'RESTORE', resourceType: 'crop', resourceId: cropId,
        description: 'Crop restored', metadata: { ownerId, restoredAt: restoredAt.toISOString() },
      });
      return crop;
    });
  }

  async archive(
    userId: string,
    role: UserRole,
    cropId: string,
  ) {
    /*
     * Archive is a destructive lifecycle action, so authorization must happen
     * before the mutation. Only the minimum Crop/Farm context is required.
     */
    const cropContext = await this.prisma.crop.findFirst({
      where: {
        id: cropId,
        deletedAt: null,
      },
      select: {
        id: true,
        farmId: true,
        farm: {
          select: {
            id: true,
            ownerId: true,
          },
        },
      },
    });

    if (!cropContext) {
      throw new NotFoundException('Crop not found.');
    }

    await this.authorization.assertCan({
      user: {
        userId,
        role,
      },
      module: 'farms',
      resource: 'crop',
      action: AuthorizationAction.DELETE,
      resourceId: cropContext.id,
      farmId: cropContext.farmId,
      ownerId: await this.getCurrentCropOwnerId(
        cropContext.id,
        cropContext.farm.ownerId,
      ),
    });

    return this.prisma.$transaction(async (tx) => {
      const endedAt = new Date();

      await this.relationships.terminateResourceRelationships(
        tx,
        'crop',
        cropId,
        endedAt,
        'Crop archived',
      );

      const archived = await tx.crop.update({
        where: { id: cropId },
        data: { deletedAt: endedAt },
      });
      await this.audit.createInTransaction(tx, {
        actorId: userId, action: 'ARCHIVE', resourceType: 'crop', resourceId: cropId,
        description: 'Crop archived', metadata: { farmId: cropContext.farmId, archivedAt: endedAt.toISOString() },
      });
      return archived;
    });
  }
}
