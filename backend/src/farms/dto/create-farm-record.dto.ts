import { Allow, IsOptional } from 'class-validator';

import { InputMethod } from '@prisma/client';

/** Transport DTO; field rules are owned by the central Registry. */
export class CreateFarmRecordDto {
  @Allow()
  category: string;

  @IsOptional()
  title?: string;

  @Allow()
  inputMethod: InputMethod;

  @Allow()
  data: Record<string, any>;
}
