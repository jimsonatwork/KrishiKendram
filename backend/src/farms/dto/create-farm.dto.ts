import { Allow, IsOptional } from 'class-validator';

/** Transport DTO; field rules are owned by the central Registry. */
export class CreateFarmDto {
  @Allow()
  name: string;

  @IsOptional()
  type?: string;

  @IsOptional()
  description?: string;

  @IsOptional()
  location?: string;

  @IsOptional()
  latitude?: number;

  @IsOptional()
  longitude?: number;

  @IsOptional()
  area?: number;

  @IsOptional()
  unit?: string;
}
