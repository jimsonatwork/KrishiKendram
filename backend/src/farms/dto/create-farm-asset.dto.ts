import { Allow, IsOptional } from 'class-validator';

/** Transport DTO; field rules are owned by the central Registry. */
export class CreateFarmAssetDto {
  @Allow()
  type: string;

  @IsOptional()
  name?: string;

  @IsOptional()
  quantity?: number;

  @IsOptional()
  unit?: string;

  @IsOptional()
  metadata?: Record<string, any>;
}
