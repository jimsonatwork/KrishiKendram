// ============================================================
// PART 01 - IMPORTS
// ============================================================

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

import { AuthorizationService } from '../platform/authorization/authorization.service';

import { AuthorizationAction } from '../platform/authorization/authorization.types';

import { UsersService } from './users.service';

import { CreateUserDto } from './dto/create-user.dto';

import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { SetPrivacyConsentDto } from './dto/set-privacy-consent.dto';
import { RequestContactChangeDto } from './dto/request-contact-change.dto';
import { ConfirmContactChangeDto } from './dto/confirm-contact-change.dto';
import { ContactChangeService } from './contact-change.service';

import { BulkDeleteUsersDto } from './dto/bulk-delete-users.dto';

import { LimitQueryDto } from './dto/limit-query.dto';

// ============================================================
// PART 01 END
// ============================================================

// ============================================================
// PART 02 - USERS CONTROLLER
// ============================================================

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authorizationService: AuthorizationService,
    private readonly contactChangeService: ContactChangeService,
  ) {}

  // ==========================================================
  // PART 02A - CURRENT USER
  // ==========================================================

  @Get('me')
  async getMe(@Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.READ,
      ownerId: req.user.userId,
    });

    return this.usersService.findById(req.user.userId);
  }

  @Get('me/privacy-consents')
  async getMyPrivacyConsents(@Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'userPrivacyConsentEvent',
      action: AuthorizationAction.READ,
      ownerId: req.user.userId,
    });
    return this.usersService.getMyPrivacyConsents(req.user.userId);
  }

  @Post('me/privacy-consents')
  async setMyPrivacyConsent(@Body() dto: SetPrivacyConsentDto, @Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'userPrivacyConsentEvent',
      action: AuthorizationAction.CREATE,
      ownerId: req.user.userId,
    });
    return this.usersService.setMyPrivacyConsent(req.user.userId, dto);
  }

  @Post('me/contact-challenges')
  async requestContactChange(@Body() dto: RequestContactChangeDto, @Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.UPDATE,
      ownerId: req.user.userId,
    });
    return this.contactChangeService.request(req.user.userId, dto.channel, dto.value, req.ip);
  }

  @Post('me/contact-challenges/confirm')
  async confirmContactChange(@Body() dto: ConfirmContactChangeDto, @Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.UPDATE,
      ownerId: req.user.userId,
    });
    return this.contactChangeService.confirm(req.user.userId, dto.token, req.ip);
  }

  @Patch('me/profile')
  async updateMyProfile(@Body() dto: UpdateMyProfileDto, @Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.UPDATE,
      ownerId: req.user.userId,
    });

    // Copy only explicitly permitted fields. This remains safe even if a
    // caller sends extra JSON properties and the global pipe is misconfigured.
    const profileUpdate: UpdateUserDto = {};
    if (dto.name !== undefined) profileUpdate.name = dto.name;
    if (dto.preferredLanguage !== undefined) profileUpdate.preferredLanguage = dto.preferredLanguage;
    if (dto.preferredInputMethod !== undefined) profileUpdate.preferredInputMethod = dto.preferredInputMethod;
    return this.usersService.update(req.user.userId, profileUpdate, req.user.userId);
  }

  // ==========================================================
  // PART 02A END
  // ==========================================================

  // ==========================================================
  // PART 02B - RECENT ACTIVITY
  // ==========================================================

  @Get('activity/recent')
  async getRecentActivity(
    @Req() req: any,
    @Query() query: LimitQueryDto,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.READ_ACTIVITY,
    });

    return this.usersService.getRecentActivity(query.limit ?? 50);
  }

  // ==========================================================
  // PART 02B END
  // ==========================================================

  // ==========================================================
  // PART 02C - USER ACTIVITY
  // ==========================================================

  @Get(':id/activity')
  async getActivity(
    @Req() req: any,
    @Param('id') id: string,
    @Query() query: LimitQueryDto,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.READ_ACTIVITY,
      ownerId: id,
    });

    return this.usersService.getActivity(id, query.limit ?? 50);
  }

  // ==========================================================
  // PART 02C END
  // ==========================================================

  // ==========================================================
  // PART 02D - USER HISTORY
  // ==========================================================
  //
  // Returns safe history snapshots.
  // Password hashes are removed by UsersService before
  // this data reaches the frontend.
  //
  // This section is intentionally separate so future
  // history/undo changes can be made here without touching
  // normal user CRUD routes.
  //
  // ==========================================================

  @Get(':id/relationships/history')
  async getRelationshipHistory(
    @Req() req: any,
    @Param('id') id: string,
    @Query() query: LimitQueryDto,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.READ_HISTORY,
      ownerId: id,
    })

    return this.usersService.getRelationshipHistory(
      id,
      query.limit ?? 100,
    )
  }

  @Get(':id/history')
  async getHistory(
    @Req() req: any,
    @Param('id') id: string,
    @Query() query: LimitQueryDto,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.READ_HISTORY,
      ownerId: id,
    });

    return this.usersService.getHistory(id, query.limit ?? 10);
  }

  // ==========================================================
  // PART 02D END
  // ==========================================================

  // ==========================================================
  // PART 02E - USER LIST
  // ==========================================================

  @Get()
  async findAll(@Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.READ,
    });

    return this.usersService.findAll();
  }

  // ==========================================================
  // PART 02E END
  // ==========================================================

  // ==========================================================
  // PART 02EA - AUTHORITATIVE USER LOOKUP
  // ==========================================================

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Req() req: any,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.READ,
    })

    return this.usersService.findById(id)
  }

  // ==========================================================
  // PART 02EA END
  // ==========================================================

  // ==========================================================
  // PART 02EB - CONTACT DUPLICATE CHECK
  // ==========================================================

  @Get(':id/contact-conflicts')
  async contactConflicts(
    @Param('id') id: string,
    @Query('email') email: string | undefined,
    @Query('mobile') mobile: string | undefined,
    @Req() req: any,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.UPDATE,
    })

    return this.usersService.checkContactConflicts(
      id,
      email,
      mobile,
    )
  }

  // ==========================================================
  // PART 02EB END
  // ==========================================================

  // ==========================================================
  // PART 02F - CREATE USER
  // ==========================================================

  @Post()
  async create(@Body() data: CreateUserDto, @Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.CREATE,
    });

    return this.usersService.create(data, req.user.userId);
  }

  // ==========================================================
  // PART 02F END
  // ==========================================================

  // ==========================================================
  // PART 02G - UPDATE USER
  // ==========================================================

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @Req() req: any,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.UPDATE,
    });

    return this.usersService.update(id, dto, req.user.userId);
  }

  // ==========================================================
  // PART 02G END
  // ==========================================================

  // ==========================================================
  // PART 02H - RESTORE USER HISTORY VERSION / UNDO
  // ==========================================================
  //
  // Important:
  // UsersService.restoreVersion() uses the BEFORE snapshot
  // of the selected history entry.
  //
  // Therefore this endpoint means:
  //
  //     "Undo the change represented by this version"
  //
  // rather than:
  //
  //     "Jump to the exact after-state of this version".
  //
  // This distinction should also be reflected in the UI.
  //
  // ==========================================================

  @Post(':id/history/:version/restore')
  async restoreVersion(
    @Param('id') id: string,
    @Param('version', ParseIntPipe)
    version: number,
    @Req() req: any,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.RESTORE,
    });

    return this.usersService.restoreVersion(id, version, req.user.userId);
  }

  // ==========================================================
  // PART 02H END
  // ==========================================================

  // ==========================================================
  // PART 02I - RESTORE PENDING DELETE USER
  // ==========================================================

  @Post(':id/restore')
  async restore(@Param('id') id: string, @Req() req: any) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.RESTORE,
    });

    return this.usersService.restore(id, req.user.userId);
  }

  // ==========================================================
  // PART 02I END
  // ==========================================================

  // ==========================================================
  // PART 02J - BULK DELETE
  // ==========================================================

  @Delete('bulk')
  async bulkDelete(
    @Body() body: BulkDeleteUsersDto,
    @Req() req: any,
  ) {
    await this.authorizationService.assertCan({
      user: req.user,
      module: 'platform',
      resource: 'user',
      action: AuthorizationAction.DELETE,
    });

    return this.usersService.bulkDelete(body.userIds, req.user.userId);
  }

  // ==========================================================
  // PART 02J END
  // ==========================================================
}

// ============================================================
// PART 02 END
// ============================================================
