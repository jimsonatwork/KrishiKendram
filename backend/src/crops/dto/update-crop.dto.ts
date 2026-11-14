import { OmitType, PartialType } from '@nestjs/mapped-types';

import { CreateCropDto } from './create-crop.dto';

// Farm ownership is the parent boundary; moving a Crop between farms must use
// an explicit, separately authorized transfer workflow, never ordinary update.
export class UpdateCropDto extends PartialType(OmitType(CreateCropDto, ['farmId'] as const)) {}
