import { Allow, IsOptional, IsString } from 'class-validator';

/** Transport shape; livestock field rules are owned by the central Registry. */
export class CreateLivestockDto {
  // Needed before loading the farm context used for authorization.
  @IsString()
  farmId!: string;

  @Allow()
  species!: string;

  @IsOptional()
  name?: string;

  @IsOptional()
  tag?: string;

  @IsOptional()
  breed?: string;

  @IsOptional()
  sex?: string;

  @IsOptional()
  count?: number;

  @IsOptional()
  status?: string;

  @IsOptional()
  acquiredAt?: string;

  @IsOptional()
  notes?: string;
}
