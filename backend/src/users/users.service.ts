// ============================================================
// PART 01 - IMPORTS
// ============================================================

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'

import {
  InputMethod,
  Prisma,
  UserRole,
  UserStatus,
} from '@prisma/client'

import * as bcrypt from 'bcrypt'

import { generateMemberId } from '../platform/identity/member-id'

import { PrismaService } from '../prisma/prisma.service'
import { AuditService } from '../platform/audit/audit.service'

import { RegistryService } from '../platform/registry/registry.service'
import { evaluateContactConflict } from '../platform/registry/validation-policy'

import { UpdateUserDto } from './dto/update-user.dto'

// ============================================================
// PART 01 END
// ============================================================

// ============================================================
// PART 02 - TYPES & CONSTANTS
// ============================================================

type UserSnapshot = {
  id: string
  memberId?: string | null
  name: string
  email: string | null
  mobile: string | null
  role: UserRole
  status: UserStatus
  preferredLanguage: string | null
  preferredInputMethod: InputMethod
  profileCompletion: number
  isVerified: boolean
  passwordHash?: string
}

type SafeUser = Omit<UserSnapshot, 'passwordHash'> & {
  lastLoginAt: Date | null
  lastSeenAt: Date | null
  createdAt: Date
  updatedAt: Date
}

const USER_HISTORY_RETENTION = 3

// ============================================================
// PART 02 END
// ============================================================


// ============================================================
// PART 03 - USERS SERVICE
// ============================================================

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: RegistryService,
    private readonly auditService: AuditService,
  ) {}


  private readonly privacyConsentPolicyVersions = {
    AI_ASSISTANCE: '1.0',
    CROSS_MODULE_DATA_SHARING: '1.0',
    ANALYTICS: '1.0',
    PROMOTIONAL_COMMUNICATIONS: '1.0',
  } as const;

  async getMyPrivacyConsents(userId: string) {
    const history = await this.prisma.userPrivacyConsentEvent.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 200,
      select: { id: true, purpose: true, decision: true, policyVersion: true, source: true, note: true, actorId: true, createdAt: true },
    });
    const latest = new Map<string, (typeof history)[number]>();
    for (const event of history) if (!latest.has(event.purpose)) latest.set(event.purpose, event);
    return {
      current: Object.entries(this.privacyConsentPolicyVersions).map(([purpose, policyVersion]) => {
        const event = latest.get(purpose);
        const currentPolicyDecision = event?.policyVersion === policyVersion ? event.decision : 'NOT_SET';
        return { purpose, policyVersion, granted: currentPolicyDecision === 'GRANTED', decision: currentPolicyDecision, changedAt: event?.createdAt ?? null };
      }),
      history,
    };
  }

  async setMyPrivacyConsent(userId: string, dto: { purpose: 'AI_ASSISTANCE' | 'CROSS_MODULE_DATA_SHARING' | 'ANALYTICS' | 'PROMOTIONAL_COMMUNICATIONS'; granted: boolean; note?: string }) {
    const purposeResult = this.registry.validateResourceField('userPrivacyConsentEvent', 'purpose', dto.purpose);
    if (!purposeResult.valid) throw new BadRequestException(purposeResult.errors);
    const policyVersion = this.privacyConsentPolicyVersions[dto.purpose];
    if (!policyVersion) throw new BadRequestException('Unsupported privacy consent purpose');
    const decision = dto.granted ? 'GRANTED' : 'REVOKED';
    const decisionResult = this.registry.validateResourceField('userPrivacyConsentEvent', 'decision', decision);
    if (!decisionResult.valid) throw new BadRequestException(decisionResult.errors);
    if (dto.note !== undefined) {
      const noteResult = this.registry.validateResourceField('userPrivacyConsentEvent', 'note', dto.note);
      if (!noteResult.valid) throw new BadRequestException(noteResult.errors);
    }
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.userPrivacyConsentEvent.findFirst({
        where: { userId, purpose: dto.purpose },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      if (current?.decision === decision && current.policyVersion === policyVersion) return { changed: false, event: current };
      const event = await tx.userPrivacyConsentEvent.create({
        data: { userId, actorId: userId, purpose: dto.purpose, decision, policyVersion, source: 'SELF_SERVICE', note: dto.note?.trim() || null },
      });
      await this.auditService.createInTransaction(tx, {
        actorId: userId,
        action: decision === 'GRANTED' ? 'USER_PRIVACY_CONSENT_GRANTED' : 'USER_PRIVACY_CONSENT_REVOKED',
        resourceType: 'UserPrivacyConsentEvent',
        resourceId: event.id,
        description: 'User changed a platform privacy preference',
        metadata: { purpose: dto.purpose, decision, policyVersion, source: 'SELF_SERVICE' },
      });
      return { changed: true, event };
    });
  }

  private async assertActiveSuperAdmin(
    tx: Prisma.TransactionClient,
    actorId: string | undefined,
    message: string,
    canonicalGodModeOnly = false,
  ) {
    const actor = actorId
      ? await tx.user.findUnique({
          where: { id: actorId },
          select: { role: true, status: true, email: true },
        })
      : null;
    if (!actor || actor.role !== UserRole.SUPER_ADMIN || actor.status !== UserStatus.ACTIVE ||
        (canonicalGodModeOnly && actor.email?.toLowerCase() !== 'jimson@jimson.jimson')) {
      throw new ForbiddenException(message);
    }
    return actor;
  }

  // ==========================================================
  // PART 03A - USER LIST
  // ==========================================================

  async findAll() {
    return this.prisma.user.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        memberId: true,
        name: true,
        email: true,
        mobile: true,
        role: true,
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
    })
  }

  // ==========================================================
  // PART 03A END
  // ==========================================================

  // ==========================================================
  // PART 03AA - CONTACT DUPLICATE CHECK
  // ==========================================================

  async checkContactConflicts(
    userId: string,
    email?: string,
    mobile?: string,
  ) {
    const normalizedEmail =
      email?.trim().toLowerCase() || undefined
    const normalizedMobile =
      mobile?.trim() || undefined

    const [emailOwner, mobileOwner, pairOwner] =
      await Promise.all([
        normalizedEmail
          ? this.prisma.user.findFirst({
              where: {
                email: normalizedEmail,
                NOT: { id: userId },
              },
              select: { id: true },
            })
          : null,
        normalizedMobile
          ? this.prisma.user.findFirst({
              where: {
                mobile: normalizedMobile,
                NOT: { id: userId },
              },
              select: { id: true },
            })
          : null,
        normalizedEmail && normalizedMobile
          ? this.prisma.user.findFirst({
              where: {
                email: normalizedEmail,
                mobile: normalizedMobile,
                NOT: { id: userId },
              },
              select: { id: true },
            })
          : null,
      ])

    return {
      emailInUse: Boolean(emailOwner),
      mobileInUse: Boolean(mobileOwner),
      combinationInUse: Boolean(pairOwner),
      emailAction: emailOwner ? evaluateContactConflict('EMAIL').action : 'ALLOW',
      mobileAction: mobileOwner ? evaluateContactConflict('MOBILE').action : 'ALLOW',
      combinationAction: pairOwner ? evaluateContactConflict('EMAIL_MOBILE_COMBINATION').action : 'ALLOW',
    }
  }

  // ==========================================================
  // PART 03AA END
  // ==========================================================


  // ==========================================================
  // PART 03B - USER LOOKUP
  // ==========================================================

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        memberId: true,
        name: true,
        email: true,
        mobile: true,
        role: true,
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
    })

    if (!user) {
      throw new NotFoundException('User not found')
    }

    return user
  }

  async findByEmailOrMobile(identifier: string) {
    return this.prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { mobile: identifier },
        ],
      },
    })
  }

  // ==========================================================
  // PART 03B END
  // ==========================================================


  // ==========================================================
  // PART 03C - CREATE USER
  // ==========================================================

  async create(
    data: {
      name: string
      email: string
      password: string
    },
    actorId?: string,
  ) {
    const name =
      this.validateUserField(
        'name',
        data.name,
      ) as string

    const email =
      this.validateUserField(
        'email',
        data.email,
      ) as string

    const existing = await this.prisma.user.findFirst({
      where: {
        email,
      },
      select: {
        id: true,
      },
    })

    if (existing) {
      throw new BadRequestException(
        'Email address is already in use',
      )
    }

    const passwordResult =
      this.registry.validateField(
        'userPassword',
        data.password,
      )

    if (!passwordResult.valid) {
      throw new BadRequestException(
        passwordResult.errors.join(' '),
      )
    }

    const passwordHash = await bcrypt.hash(
      data.password,
      12,
    )

    const role =
      this.validateUserField(
        'role',
        UserRole.FARMER,
      ) as UserRole

    const memberId = generateMemberId()

    const user = await this.prisma.$transaction(
      async (tx) => {
        const created = await tx.user.create({
          data: {
            memberId,
            name,
            email,
            passwordHash,
            role,
          },
        })

        await this.auditService.createInTransaction(tx, {
          actorId: actorId ?? null,
          action: 'USER_CREATED',
          resourceType: 'USER',
          resourceId: created.id,
          description: `User ${created.name} was created`,
          metadata: {
            result: 'SUCCESS',
            email: created.email,
            role: created.role,
          },
        })

        return created
      },
    )

    const {
      passwordHash: _passwordHash,
      refreshTokenHash: _refreshTokenHash,
      ...safeUser
    } = user

    return safeUser
  }

  // ==========================================================
  // PART 03C END
  // ==========================================================


  // ==========================================================
  // PART 04 - UPDATE USER
  // ==========================================================

  async update(
    id: string,
    dto: UpdateUserDto,
    actorId?: string,
    transaction?: Prisma.TransactionClient,
  ) {
    const updateInTransaction = async (tx: Prisma.TransactionClient) => {
        const currentUser = await tx.user.findUnique({
          where: { id },
        })

        if (!currentUser) {
          throw new NotFoundException(
            'User not found',
          )
        }
        const actor = actorId ? await tx.user.findUnique({ where: { id: actorId }, select: { email: true, role: true, status: true } }) : null;
        const actorIsGodMode = actor?.role === UserRole.SUPER_ADMIN && actor.status === UserStatus.ACTIVE && actor.email?.toLowerCase() === 'jimson@jimson.jimson';
        if (currentUser.email?.toLowerCase() === 'jimson@jimson.jimson' && !actorIsGodMode) throw new ForbiddenException('Only the active canonical God Mode Super Admin can modify this account');
        if ((dto.role !== undefined || (dto.status !== undefined && currentUser.role === UserRole.SUPER_ADMIN)) &&
            (actor?.role !== UserRole.SUPER_ADMIN || actor.status !== UserStatus.ACTIVE)) {
          throw new ForbiddenException('Only an active Super Admin may change user roles or the status of a Super Admin account');
        }
        if (dto.status === UserStatus.DELETED || dto.status === UserStatus.PENDING_DELETE) {
          throw new BadRequestException('Use the dedicated user deletion workflow to mark an account for deletion');
        }

        if (
          currentUser.status === UserStatus.DELETED &&
          dto.status !== undefined
        ) {
          throw new BadRequestException(
            'Deleted users cannot be changed through normal editing',
          )
        }

        if (
          currentUser.status === UserStatus.PENDING_DELETE &&
          dto.status !== undefined
        ) {
          throw new BadRequestException(
            'Users pending deletion must be restored through the restore endpoint',
          )
        }

        let normalizedEmail:
          | string
          | null
          | undefined

        let normalizedMobile:
          | string
          | null
          | undefined

        let normalizedName:
          | string
          | undefined

        let normalizedPreferredLanguage:
          | string
          | null
          | undefined

        let normalizedProfileCompletion:
          | number
          | undefined

        if (dto.name !== undefined) {
          normalizedName =
            this.validateUserField(
              'name',
              dto.name,
            ) as string
        }

        if (dto.email !== undefined) {
          const value =
            this.validateUserField(
              'email',
              dto.email,
            )

          normalizedEmail =
            value === null ||
            value === undefined
              ? null
              : String(value)
        }

        if (dto.mobile !== undefined) {
          const value =
            this.validateUserField(
              'mobile',
              dto.mobile,
            )

          normalizedMobile =
            value === null ||
            value === undefined ||
            value === ''
              ? null
              : String(value)
        }

        if (
          dto.preferredLanguage !== undefined
        ) {
          const value =
            this.validateUserField(
              'preferredLanguage',
              dto.preferredLanguage,
            )

          normalizedPreferredLanguage =
            value === ''
              ? null
              : String(value)
        }

        if (
          dto.profileCompletion !== undefined
        ) {
          normalizedProfileCompletion =
            this.validateUserField(
              'profileCompletion',
              dto.profileCompletion,
            ) as number
        }

        if (
          normalizedEmail !== undefined &&
          normalizedEmail !== currentUser.email
        ) {
          const existing =
            await tx.user.findFirst({
              where: {
                email: normalizedEmail,
                NOT: { id },
              },
              select: {
                id: true,
              },
            })

          if (existing) {
            throw new BadRequestException(
              'Email address is already in use',
            )
          }
        }

        if (
          normalizedMobile !== undefined &&
          normalizedMobile !== currentUser.mobile
        ) {
          const existing =
            normalizedMobile === null
              ? null
              : await tx.user.findFirst({
                  where: {
                    mobile: normalizedMobile,
                    NOT: { id },
                  },
                  select: {
                    id: true,
                  },
                })

          if (existing) {
            throw new BadRequestException(
              'Mobile number is already in use',
            )
          }
        }

        const removingLastActiveSuperAdmin =
          currentUser.role === UserRole.SUPER_ADMIN &&
          currentUser.status === UserStatus.ACTIVE &&
          (
            (
              dto.role !== undefined &&
              dto.role !== UserRole.SUPER_ADMIN
            ) ||
            (
              dto.status !== undefined &&
              dto.status !== UserStatus.ACTIVE
            )
          )

        if (removingLastActiveSuperAdmin) {
          await this.ensureAnotherActiveSuperAdmin(
            tx,
            id,
          )
        }

        const beforeData =
          this.createUserSnapshot(
            currentUser,
          )

        const updateData: Record<
          string,
          unknown
        > = {}

        if (normalizedName !== undefined) {
          updateData.name = normalizedName
        }

        if (normalizedEmail !== undefined) {
          updateData.email = normalizedEmail
        }

        if (normalizedMobile !== undefined) {
          updateData.mobile = normalizedMobile
        }

        if (dto.role !== undefined) {
          updateData.role =
            this.validateUserField(
              'role',
              dto.role,
            ) as UserRole
        }

        if (dto.status !== undefined) {
          updateData.status =
            this.validateUserField(
              'status',
              dto.status,
            ) as UserStatus
        }

        if (
          normalizedPreferredLanguage !== undefined
        ) {
          updateData.preferredLanguage =
            normalizedPreferredLanguage
        }

        if (
          dto.preferredInputMethod !== undefined
        ) {
          updateData.preferredInputMethod =
            this.validateUserField(
              'preferredInputMethod',
              dto.preferredInputMethod,
            ) as InputMethod
        }

        if (
          normalizedProfileCompletion !== undefined
        ) {
          updateData.profileCompletion =
            normalizedProfileCompletion
        }

        if (dto.isVerified !== undefined) {
          updateData.isVerified =
            this.validateUserField(
              'isVerified',
              dto.isVerified,
            ) as boolean
        }

        if (dto.password !== undefined) {
          const passwordResult =
            this.registry.validateField(
              'userPassword',
              dto.password,
            )

          if (!passwordResult.valid) {
            throw new BadRequestException(
              passwordResult.errors.join(' '),
            )
          }

          updateData.passwordHash =
            await bcrypt.hash(
              dto.password,
              12,
            )

          updateData.refreshTokenHash = null
        }

        const updatedUser =
          await tx.user.update({
            where: { id },
            data: updateData,
            select: {
              id: true,
              name: true,
              email: true,
              mobile: true,
              role: true,
              status: true,
              preferredLanguage: true,
              preferredInputMethod: true,
              profileCompletion: true,
              isVerified: true,
              passwordHash: true,
              lastLoginAt: true,
              lastSeenAt: true,
              createdAt: true,
              updatedAt: true,
            },
          })

        if (
          dto.password !== undefined ||
          (dto.status !== undefined && dto.status !== currentUser.status)
        ) {
          await tx.authSession.updateMany({
            where: { userId: id, revokedAt: null },
            data: {
              revokedAt: new Date(),
              revokeReason: dto.password !== undefined
                ? 'PASSWORD_CHANGED'
                : 'ACCOUNT_STATUS_CHANGED',
            },
          })
        }

        const afterData =
          this.createUserSnapshot(
            updatedUser,
          )

        const changedFields =
          this.getChangedFields(
            beforeData,
            afterData,
          )

        if (changedFields.length > 0) {
          const action =
            dto.password !== undefined
              ? 'USER_UPDATED_PASSWORD'
              : 'USER_UPDATED'

          await this.createHistoryEntry(
            tx,
            {
              userId: id,
              actorId,
              action,
              beforeData,
              afterData,
              changedFields,
            },
          )

          await tx.auditEvent.create({
            data: {
              actorId: actorId ?? null,
              action,
              resourceType: 'USER',
              resourceId: id,
              description:
                `User ${updatedUser.name} was updated`,
              metadata: {
                changedFields,
              },
            },
          })
        }

        return this.toSafeUser(
          updatedUser,
        )
    }
    return transaction
      ? updateInTransaction(transaction)
      : this.prisma.$transaction(updateInTransaction)
  }

  // ==========================================================
  // PART 04 END
  // ==========================================================


  // ==========================================================
  // PART 05 - USER HISTORY
  // ==========================================================

  async getHistory(
    id: string,
    limit = 10,
  ) {
    const user =
      await this.prisma.user.findUnique({
        where: { id },
        select: { id: true },
      })

    if (!user) {
      throw new NotFoundException(
        'User not found',
      )
    }

    const history =
      await this.prisma.userHistory.findMany({
        where: { userId: id },
        orderBy: {
          version: 'desc',
        },
        take: Math.min(
          Math.max(limit, 1),
          50,
        ),
        select: {
          id: true,
          userId: true,
          version: true,
          action: true,
          actorId: true,
          beforeData: true,
          afterData: true,
          changedFields: true,
          createdAt: true,
          actor: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      })

    return history.map(
      (entry) => ({
        ...entry,
        beforeData:
          this.removeSensitiveHistoryData(
            entry.beforeData,
          ),
        afterData:
          this.removeSensitiveHistoryData(
            entry.afterData,
          ),
      }),
    )
  }

  // ==========================================================
  // PART 05 END
  // ==========================================================


  // ==========================================================
  // PART 06 - RESTORE USER VERSION
  // ==========================================================

  async restoreVersion(
    id: string,
    version: number,
    actorId?: string,
  ) {
    if (
      !Number.isInteger(version) ||
      version < 1
    ) {
      throw new BadRequestException(
        'Invalid history version',
      )
    }

    return this.prisma.$transaction(
      async (tx) => {
        const current =
          await tx.user.findUnique({
            where: { id },
          })

        if (!current) {
          throw new NotFoundException(
            'User not found',
          )
        }

        const history =
          await tx.userHistory.findUnique({
            where: {
              userId_version: {
                userId: id,
                version,
              },
            },
          })

        if (!history) {
          throw new NotFoundException(
            'User history version not found',
          )
        }

        const snapshot =
          this.parseHistorySnapshot(
            history.beforeData,
          )

        if (!snapshot) {
          throw new BadRequestException(
            'This history entry cannot be restored',
          )
        }

        if (snapshot.role !== current.role || current.role === UserRole.SUPER_ADMIN || snapshot.role === UserRole.SUPER_ADMIN) {
          await this.assertActiveSuperAdmin(
            tx,
            actorId,
            'Only an active Super Admin may restore privileged user roles or status',
            current.email?.toLowerCase() === 'jimson@jimson.jimson' || snapshot.email?.toLowerCase() === 'jimson@jimson.jimson',
          );
        }

        if (
          snapshot.role === UserRole.SUPER_ADMIN &&
          snapshot.status === UserStatus.ACTIVE
        ) {
          await this.ensureValidSuperAdminRestore(
            tx,
            id,
          )
        }

        const removingLastActiveSuperAdmin =
          current.role === UserRole.SUPER_ADMIN &&
          current.status === UserStatus.ACTIVE &&
          (
            snapshot.role !==
              UserRole.SUPER_ADMIN ||
            snapshot.status !==
              UserStatus.ACTIVE
          )

        if (
          removingLastActiveSuperAdmin
        ) {
          await this.ensureAnotherActiveSuperAdmin(
            tx,
            id,
          )
        }

        if (
          snapshot.email !== null &&
          snapshot.email !== current.email
        ) {
          const existing =
            await tx.user.findFirst({
              where: {
                email: snapshot.email,
                NOT: { id },
              },
              select: {
                id: true,
              },
            })

          if (existing) {
            throw new BadRequestException(
              'The historical email address is already in use',
            )
          }
        }

        if (
          snapshot.mobile !== null &&
          snapshot.mobile !== current.mobile
        ) {
          const existing =
            await tx.user.findFirst({
              where: {
                mobile: snapshot.mobile,
                NOT: { id },
              },
              select: {
                id: true,
              },
            })

          if (existing) {
            throw new BadRequestException(
              'The historical mobile number is already in use',
            )
          }
        }

        const beforeData =
          this.createUserSnapshot(
            current,
          )

        const restoredName =
          this.validateUserField(
            'name',
            snapshot.name,
          ) as string
        const restoredEmail =
          this.validateUserField(
            'email',
            snapshot.email,
          ) as string | null
        const restoredMobile =
          this.validateUserField(
            'mobile',
            snapshot.mobile,
          ) as string | null
        const restoredRole =
          this.validateUserField(
            'role',
            snapshot.role,
          ) as UserRole
        const restoredStatus =
          this.validateUserField(
            'status',
            snapshot.status,
          ) as UserStatus
        const restoredPreferredLanguage =
          this.validateUserField(
            'preferredLanguage',
            snapshot.preferredLanguage,
          ) as string | null
        const restoredPreferredInputMethod =
          this.validateUserField(
            'preferredInputMethod',
            snapshot.preferredInputMethod,
          ) as InputMethod
        const restoredProfileCompletion =
          this.validateUserField(
            'profileCompletion',
            snapshot.profileCompletion,
          ) as number
        const restoredIsVerified =
          this.validateUserField(
            'isVerified',
            snapshot.isVerified,
          ) as boolean

        const updateData: Record<
          string,
          unknown
        > = {
          name: restoredName,
          email: restoredEmail,
          mobile: restoredMobile,
          role: restoredRole,
          status: restoredStatus,
          preferredLanguage:
            restoredPreferredLanguage,
          preferredInputMethod:
            restoredPreferredInputMethod,
          profileCompletion:
            restoredProfileCompletion,
          isVerified:
            restoredIsVerified,
          deletionRequested:
            restoredStatus ===
            UserStatus.PENDING_DELETE,
          deletionRequestedAt:
            restoredStatus ===
            UserStatus.PENDING_DELETE
              ? current.deletionRequestedAt
              : null,
        }


// Passwords are intentionally excluded from
// historical snapshots and can never be restored
// from account history.
updateData.refreshTokenHash = null

        const restored =
          await tx.user.update({
            where: { id },
            data: updateData,
            select: {
              id: true,
              name: true,
              email: true,
              mobile: true,
              role: true,
              status: true,
              preferredLanguage: true,
              preferredInputMethod: true,
              profileCompletion: true,
              isVerified: true,
              passwordHash: true,
              lastLoginAt: true,
              lastSeenAt: true,
              createdAt: true,
              updatedAt: true,
            },
          })

        await tx.authSession.updateMany({
          where: { userId: id, revokedAt: null },
          data: {
            revokedAt: new Date(),
            revokeReason: 'ACCOUNT_HISTORY_RESTORED',
          },
        })

        const afterData =
          this.createUserSnapshot(
            restored,
          )

        const changedFields =
          this.getChangedFields(
            beforeData,
            afterData,
          )

        const latest =
          await tx.userHistory.findFirst({
            where: { userId: id },
            orderBy: {
              version: 'desc',
            },
            select: {
              version: true,
            },
          })

        const nextVersion =
          (latest?.version ?? 0) + 1

        await tx.userHistory.create({
          data: {
            userId: id,
            version: nextVersion,
            actorId: actorId ?? null,
            action:
              'USER_VERSION_RESTORED',
            beforeData:
              beforeData as object,
            afterData:
              afterData as object,
            changedFields:
              changedFields as object,
          },
        })

        await this.pruneHistory(
          tx,
          id,
        )

        await tx.auditEvent.create({
          data: {
            actorId: actorId ?? null,
            action:
              'USER_VERSION_RESTORED',
            resourceType: 'USER',
            resourceId: id,
            description:
              `User ${restored.name} was restored to history version ${version}`,
            metadata: {
              restoredVersion: version,
              changedFields,
            },
          },
        })

        return this.toSafeUser(
          restored,
        )
      },
    )
  }

  // ==========================================================
  // PART 06 END
  // ==========================================================


  // ==========================================================
  // PART 07 - BULK DELETE
  // ==========================================================

  async bulkDelete(
    userIds: string[],
    actorId?: string,
  ) {
    const uniqueUserIds = [
      ...new Set(
        userIds.filter(
          (id) =>
            typeof id === 'string' &&
            id.trim().length > 0,
        ),
      ),
    ]

    if (uniqueUserIds.length === 0) {
      throw new BadRequestException(
        'At least one user ID is required',
      )
    }

    if (
      actorId &&
      uniqueUserIds.includes(actorId)
    ) {
      throw new BadRequestException(
        'You cannot delete your own account through bulk deletion',
      )
    }

    const users =
      await this.prisma.user.findMany({
        where: {
          id: {
            in: uniqueUserIds,
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          mobile: true,
          role: true,
          status: true,
          preferredLanguage: true,
          preferredInputMethod: true,
          profileCompletion: true,
          isVerified: true,
          passwordHash: true,
          lastLoginAt: true,
          lastSeenAt: true,
          createdAt: true,
          updatedAt: true,
        },
      })

    if (
      users.length !==
      uniqueUserIds.length
    ) {
      throw new NotFoundException(
        'One or more users were not found',
      )
    }

    const actor = actorId ? await this.prisma.user.findUnique({ where: { id: actorId }, select: { email: true, role: true } }) : null; const actorIsGodMode = actor?.role === UserRole.SUPER_ADMIN && actor.email?.toLowerCase() === 'jimson@jimson.jimson'; if (users.some((user) => user.email?.toLowerCase() === 'jimson@jimson.jimson') && !actorIsGodMode) throw new BadRequestException('Only the canonical God Mode Super Admin can delete this account');
    const activeSuperAdmins =
      users.filter(
        (user) =>
          user.role === UserRole.SUPER_ADMIN &&
          user.status === UserStatus.ACTIVE,
      )

    if (
      activeSuperAdmins.length > 0
    ) {
      const total =
        await this.prisma.user.count({
          where: {
            role: UserRole.SUPER_ADMIN,
            status: UserStatus.ACTIVE,
          },
        })

      if (
        total -
          activeSuperAdmins.length <
        1
      ) {
        throw new BadRequestException(
          'Cannot delete the last active SUPER_ADMIN',
        )
      }
    }

    const now = new Date()

    const targets =
      users.filter(
        (user) =>
          user.status !== UserStatus.DELETED,
      )

    await this.prisma.$transaction(
      async (tx) => {
        const deletesCanonicalGod = targets.some((user) => user.email?.toLowerCase() === 'jimson@jimson.jimson');
        if (deletesCanonicalGod) {
          await this.assertActiveSuperAdmin(
            tx,
            actorId,
            'Only the active canonical God Mode Super Admin can delete this account',
            true,
          );
        } else if (targets.some((user) => user.role === UserRole.SUPER_ADMIN)) {
          await this.assertActiveSuperAdmin(
            tx,
            actorId,
            'Only an active Super Admin may delete a Super Admin account',
          );
        }
        for (const user of targets) {
          if (
            user.status ===
            UserStatus.PENDING_DELETE
          ) {
            continue
          }

          const beforeData =
            this.createUserSnapshot(
              user,
            )

          const updated =
            await tx.user.update({
              where: {
                id: user.id,
              },
              data: {
                status:
                  this.validateUserField(
                    'status',
                    UserStatus.PENDING_DELETE,
                  ) as UserStatus,
                deletionRequested:
                  true,
                deletionRequestedAt:
                  now,
                refreshTokenHash:
                  null,
              },
              select: {
                id: true,
                name: true,
                email: true,
                mobile: true,
                role: true,
                status: true,
                preferredLanguage: true,
                preferredInputMethod: true,
                profileCompletion: true,
                isVerified: true,
                passwordHash: true,
                lastLoginAt: true,
                lastSeenAt: true,
                createdAt: true,
                updatedAt: true,
              },
            })

          await tx.authSession.updateMany({
            where: { userId: user.id, revokedAt: null },
            data: {
              revokedAt: now,
              revokeReason: 'ACCOUNT_DELETE_REQUESTED',
            },
          })

          const afterData =
            this.createUserSnapshot(
              updated,
            )

          const changedFields =
            this.getChangedFields(
              beforeData,
              afterData,
            )

          await this.createHistoryEntry(
            tx,
            {
              userId: user.id,
              actorId,
              action:
                'USER_DELETE_REQUESTED',
              beforeData,
              afterData,
              changedFields,
            },
          )

          await tx.auditEvent.create({
            data: {
              actorId: actorId ?? null,
              action:
                'USER_DELETE_REQUESTED',
              resourceType: 'USER',
              resourceId: user.id,
              description:
                `User ${user.name} was marked for deletion`,
              metadata: {
                changedFields,
              },
            },
          })
        }
      },
    )

    return {
      message:
        `${targets.filter(
          (user) =>
            user.status !==
            UserStatus.PENDING_DELETE,
        ).length} user(s) marked for deletion`,
      count:
        targets.filter(
          (user) =>
            user.status !==
            UserStatus.PENDING_DELETE,
        ).length,
    }
  }

  // ==========================================================
  // PART 07 END
  // ==========================================================


  // ==========================================================
  // PART 08 - DELETE RESTORE
  // ==========================================================

  async restore(
    id: string,
    actorId?: string,
  ) {
    const currentUser =
      await this.prisma.user.findUnique({
        where: { id },
      })

    if (!currentUser) {
      throw new NotFoundException(
        'User not found',
      )
    }

    if (
      currentUser.status !==
      UserStatus.PENDING_DELETE
    ) {
      throw new BadRequestException(
        'Only users pending deletion can be restored',
      )
    }

    return this.restoreToStatus(
      id,
      UserStatus.ACTIVE,
      actorId,
      'USER_RESTORED',
    )
  }

  private async restoreToStatus(
    id: string,
    status: UserStatus,
    actorId?: string,
    action = 'USER_RESTORED',
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const current =
          await tx.user.findUnique({
            where: { id },
          })

        if (!current) {
          throw new NotFoundException(
            'User not found',
          )
        }

        if (current.status !== UserStatus.PENDING_DELETE) {
          throw new BadRequestException(
            'Only users pending deletion can be restored',
          )
        }

        if (current.role === UserRole.SUPER_ADMIN) {
          await this.assertActiveSuperAdmin(
            tx,
            actorId,
            'Only an active Super Admin may restore a Super Admin account',
            current.email?.toLowerCase() === 'jimson@jimson.jimson',
          );
        }

        if (
          status === UserStatus.ACTIVE &&
          current.role === UserRole.SUPER_ADMIN
        ) {
          await this.ensureValidSuperAdminRestore(
            tx,
            id,
          )
        }

        const beforeData =
          this.createUserSnapshot(
            current,
          )

        const updated =
          await tx.user.update({
            where: { id },
            data: {
              status:
                this.validateUserField(
                  'status',
                  status,
                ) as UserStatus,
              deletionRequested:
                status ===
                UserStatus.PENDING_DELETE,
              deletionRequestedAt:
                status ===
                UserStatus.PENDING_DELETE
                  ? current.deletionRequestedAt
                  : null,
            },
            select: {
              id: true,
              name: true,
              email: true,
              mobile: true,
              role: true,
              status: true,
              preferredLanguage: true,
              preferredInputMethod: true,
              profileCompletion: true,
              isVerified: true,
              passwordHash: true,
              lastLoginAt: true,
              lastSeenAt: true,
              createdAt: true,
              updatedAt: true,
            },
          })

        if (current.status !== status) {
          await tx.authSession.updateMany({
            where: { userId: id, revokedAt: null },
            data: {
              revokedAt: new Date(),
              revokeReason: 'ACCOUNT_STATUS_CHANGED',
            },
          })
        }

        const afterData =
          this.createUserSnapshot(
            updated,
          )

        const changedFields =
          this.getChangedFields(
            beforeData,
            afterData,
          )

        await this.createHistoryEntry(
          tx,
          {
            userId: id,
            actorId,
            action,
            beforeData,
            afterData,
            changedFields,
          },
        )

        await tx.auditEvent.create({
          data: {
            actorId: actorId ?? null,
            action,
            resourceType: 'USER',
            resourceId: id,
            description:
              `User ${updated.name} was restored`,
            metadata: {
              changedFields,
            },
          },
        })

        return this.toSafeUser(
          updated,
        )
      },
    )
  }

  // ==========================================================
  // PART 08 END
  // ==========================================================


  // ==========================================================
  // PART 09 - ACTIVITY
  // ==========================================================

  async getActivity(
    id: string,
    limit = 50,
  ) {
    const user =
      await this.prisma.user.findUnique({
        where: { id },
        select: { id: true },
      })

    if (!user) {
      throw new NotFoundException(
        'User not found',
      )
    }

    return this.auditService.getUserActivity(
      id,
      limit,
    )
  }

  async getRecentActivity(
    limit = 50,
  ) {
    return this.auditService.getRecentActivity(
      limit,
    )
  }

  async getRelationshipHistory(id: string, limit = 100) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true },
    })

    if (!user) {
      throw new NotFoundException('User not found')
    }

    return this.prisma.resourceRelationship.findMany({
      where: { userId: id },
      orderBy: [
        { validFrom: 'desc' },
        { createdAt: 'desc' },
      ],
      take: Math.min(Math.max(limit, 1), 200),
      select: {
        id: true,
        resourceType: true,
        resourceId: true,
        relationshipType: true,
        status: true,
        validFrom: true,
        validUntil: true,
        endedAt: true,
        endedReason: true,
        evidenceId: true,
        createdBy: true,
        updatedBy: true,
        createdAt: true,
        updatedAt: true,
      },
    })
  }

  // ==========================================================
  // PART 09 END
  // ==========================================================
// ==========================================================
// PART 10 - HISTORY HELPERS
// ==========================================================

private createUserSnapshot(
  user: {
    id: string
    name: string
    email: string | null
    mobile: string | null
    role: UserRole
    status: UserStatus
    preferredLanguage: string | null
    preferredInputMethod: InputMethod
    profileCompletion: number
    isVerified: boolean
  },
): UserSnapshot {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    status: user.status,
    preferredLanguage:
      user.preferredLanguage,
    preferredInputMethod:
      user.preferredInputMethod,
    profileCompletion:
      user.profileCompletion,
    isVerified:
      user.isVerified,
  }
}

private getChangedFields(
  beforeData: UserSnapshot,
  afterData: UserSnapshot,
) {
  const fields = [
    'name',
    'email',
    'mobile',
    'role',
    'status',
    'preferredLanguage',
    'preferredInputMethod',
    'profileCompletion',
    'isVerified',
  ] as const

  return fields.filter(
    (field) =>
      JSON.stringify(
        beforeData[field],
      ) !==
      JSON.stringify(
        afterData[field],
      ),
  )
}

private parseHistorySnapshot(
  data: unknown,
): UserSnapshot | null {
  if (
    !data ||
    typeof data !== 'object'
  ) {
    return null
  }

  const snapshot =
    data as Record<
      string,
      unknown
    >

  if (
    typeof snapshot.id !== 'string' ||
    typeof snapshot.name !== 'string' ||
    !Object.values(UserRole).includes(
      snapshot.role as UserRole,
    ) ||
    !Object.values(UserStatus).includes(
      snapshot.status as UserStatus,
    )
  ) {
    return null
  }

  return {
    id: snapshot.id,
    name: snapshot.name,
    email:
      snapshot.email === null
        ? null
        : String(snapshot.email),
    mobile:
      snapshot.mobile === null
        ? null
        : String(snapshot.mobile),
    role:
      snapshot.role as UserRole,
    status:
      snapshot.status as UserStatus,
    preferredLanguage:
      snapshot.preferredLanguage === null
        ? null
        : String(
            snapshot.preferredLanguage,
          ),
    preferredInputMethod:
      snapshot.preferredInputMethod as InputMethod,
    profileCompletion:
      Number(
        snapshot.profileCompletion ?? 0,
      ),
    isVerified:
      Boolean(
        snapshot.isVerified,
      ),
  }
}

private removeSensitiveHistoryData(
  data: unknown,
) {
  if (
    !data ||
    typeof data !== 'object'
  ) {
    return data
  }

  const sanitized = {
    ...(data as Record<
      string,
      unknown
    >),
  }

  // Credential material must never be
  // exposed through user history.
  delete sanitized.passwordHash
  delete sanitized.refreshTokenHash

  return sanitized
}

private toSafeUser(
  user: UserSnapshot & {
    lastLoginAt?: Date | null
    lastSeenAt?: Date | null
    createdAt?: Date
    updatedAt?: Date
  },
): SafeUser {
  const {
    passwordHash: _passwordHash,
    ...safeUser
  } = user

  return safeUser as SafeUser
}

// ==========================================================
// PART 10 END
// ==========================================================

  // ==========================================================
  // PART 11 - HISTORY CREATION & RETENTION
  // ==========================================================

  private async createHistoryEntry(
    tx: any,
    data: {
      userId: string
      actorId?: string
      action: string
      beforeData: UserSnapshot
      afterData: UserSnapshot
      changedFields: string[]
    },
  ) {
    const latest =
      await tx.userHistory.findFirst({
        where: {
          userId: data.userId,
        },
        orderBy: {
          version: 'desc',
        },
        select: {
          version: true,
        },
      })

    const version =
      (latest?.version ?? 0) + 1

    await tx.userHistory.create({
      data: {
        userId: data.userId,
        version,
        actorId:
          data.actorId ?? null,
        action: data.action,
        beforeData:
          data.beforeData as object,
        afterData:
          data.afterData as object,
        changedFields:
          data.changedFields as object,
      },
    })

    await this.pruneHistory(
      tx,
      data.userId,
    )

    return version
  }

  private async pruneHistory(
    tx: any,
    userId: string,
  ) {
    const oldEntries =
      await tx.userHistory.findMany({
        where: {
          userId,
        },
        orderBy: {
          version: 'desc',
        },
        skip: USER_HISTORY_RETENTION,
        select: {
          id: true,
        },
      })

    if (oldEntries.length === 0) {
      return
    }

    await tx.userHistory.deleteMany({
      where: {
        id: {
          in: oldEntries.map(
            (entry: { id: string }) =>
              entry.id,
          ),
        },
      },
    })
  }

  // ==========================================================
  // PART 11 END
  // ==========================================================


  // ==========================================================
  // PART 12 - SUPER ADMIN PROTECTION
  // ==========================================================

  private async ensureAnotherActiveSuperAdmin(
    tx: any,
    excludedUserId: string,
  ) {
    const count =
      await tx.user.count({
        where: {
          role: UserRole.SUPER_ADMIN,
          status: UserStatus.ACTIVE,
          NOT: {
            id: excludedUserId,
          },
        },
      })

    if (count < 1) {
      throw new BadRequestException(
        'Cannot demote or disable the last active SUPER_ADMIN',
      )
    }
  }

  private async ensureValidSuperAdminRestore(
    tx: any,
    userId: string,
  ) {
    const user =
      await tx.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          role: true,
          status: true,
        },
      })

    if (!user) {
      throw new NotFoundException(
        'User not found',
      )
    }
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
      )

    if (!result.valid) {
      throw new BadRequestException(
        result.errors.join(' '),
      )
    }

    return result.value
  }

  // ==========================================================
  // PART 12 END
  // ==========================================================
}

// ============================================================
// PART 03 END
// ============================================================
