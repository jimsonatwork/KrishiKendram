import { OmitType, PartialType } from '@nestjs/mapped-types';

import { CreateCropDto } from './create-crop.dto';

/** Crop ownership cannot be reassigned through a field update. */
export class UpdateCropDto extends PartialType(
  OmitType(CreateCropDto, ['farmId'] as const),
) {}
