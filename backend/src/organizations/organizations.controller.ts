import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { OrganizationsService } from './organizations.service';
import {
  AcceptOrganizationInvitationDto,
  CreateOrganizationDto,
  InviteOrganizationMemberDto,
  TransferOrganizationOwnershipDto,
  UpdateOrganizationDto,
  UpdateOrganizationMemberRoleDto,
} from './dto/organization.dto';

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  create(
    @CurrentUser() user: { userId: string },
    @Body() dto: CreateOrganizationDto,
    @Req() req: any,
  ) {
    return this.organizations.create(user.userId, dto, req.ip);
  }

  @Get('mine')
  listMine(@CurrentUser() user: { userId: string }) {
    return this.organizations.listMine(user.userId);
  }

  @Post('invitations/accept')
  acceptInvitation(
    @CurrentUser() user: { userId: string },
    @Body() dto: AcceptOrganizationInvitationDto,
    @Req() req: any,
  ) {
    return this.organizations.acceptInvitation(user.userId, dto.token, req.ip, req.headers?.['user-agent']);
  }

  @Get(':organizationId')
  get(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
  ) {
    return this.organizations.get(user.userId, organizationId);
  }

  @Patch(':organizationId')
  update(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateOrganizationDto,
    @Req() req: any,
  ) {
    return this.organizations.update(user.userId, organizationId, dto, req.ip);
  }

  @Post(':organizationId/invitations')
  invite(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
    @Body() dto: InviteOrganizationMemberDto,
    @Req() req: any,
  ) {
    return this.organizations.invite(user.userId, organizationId, dto, req.ip, req.headers?.['user-agent']);
  }

  @Get(':organizationId/invitations')
  listInvitations(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
  ) {
    return this.organizations.listInvitations(user.userId, organizationId);
  }

  @Delete(':organizationId/invitations/:invitationId')
  revokeInvitation(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
    @Param('invitationId') invitationId: string,
    @Req() req: any,
  ) {
    return this.organizations.revokeInvitation(user.userId, organizationId, invitationId, req.ip);
  }

  @Patch(':organizationId/members/:targetUserId/role')
  updateMemberRole(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
    @Param('targetUserId') targetUserId: string,
    @Body() dto: UpdateOrganizationMemberRoleDto,
    @Req() req: any,
  ) {
    return this.organizations.updateMemberRole(user.userId, organizationId, targetUserId, dto.role, req.ip);
  }

  @Delete(':organizationId/members/:targetUserId')
  removeMember(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
    @Param('targetUserId') targetUserId: string,
    @Req() req: any,
  ) {
    return this.organizations.removeMember(user.userId, organizationId, targetUserId, req.ip);
  }

  @Post(':organizationId/leave')
  leave(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
    @Req() req: any,
  ) {
    return this.organizations.leave(user.userId, organizationId, req.ip);
  }

  @Post(':organizationId/transfer-ownership')
  transferOwnership(
    @CurrentUser() user: { userId: string },
    @Param('organizationId') organizationId: string,
    @Body() dto: TransferOrganizationOwnershipDto,
    @Req() req: any,
  ) {
    return this.organizations.transferOwnership(user.userId, organizationId, dto.userId, req.ip);
  }
}
