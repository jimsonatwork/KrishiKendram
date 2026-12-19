import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { OrganizationRole } from '@prisma/client';

export class CreateOrganizationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  type?: string;
}

export class UpdateOrganizationDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class InviteOrganizationMemberDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsEnum(OrganizationRole)
  role!: OrganizationRole;
}

export class AcceptOrganizationInvitationDto {
  @IsString()
  @MinLength(20)
  @MaxLength(256)
  token!: string;
}

export class UpdateOrganizationMemberRoleDto {
  @IsEnum(OrganizationRole)
  role!: OrganizationRole;
}

export class TransferOrganizationOwnershipDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  userId!: string;
}
