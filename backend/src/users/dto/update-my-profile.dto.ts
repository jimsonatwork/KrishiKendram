import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { InputMethod } from '@prisma/client';

/** Self-service profile fields only. Contact identifiers and account authority
 * are intentionally excluded; they require their dedicated verified workflows. */
export class UpdateMyProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  preferredLanguage?: string;

  @IsOptional()
  @IsEnum(InputMethod)
  preferredInputMethod?: InputMethod;
}
