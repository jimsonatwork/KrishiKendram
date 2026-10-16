import { CropSeason, CropStatus } from '@prisma/client';
import { Allow, IsOptional, IsString } from 'class-validator';

/**
 * Transport shape only. Crop business validation lives in the central Registry
 * and is executed by CropsService after authorization. Keep farmId's string
 * guard because it is needed to load the minimum farm context for authorization.
 */
export class CreateCropDto {
  @IsString()
  farmId: string;

  @Allow()
  name: string;

  @IsOptional()
  variety?: string;

  @Allow()
  season: CropSeason;

  @IsOptional()
  status?: CropStatus;

  @IsOptional()
  sowingDate?: string;

  @IsOptional()
  harvestDate?: string;

  @IsOptional()
  area?: number;

  @IsOptional()
  unit?: string;

  @IsOptional()
  notes?: string;
}
