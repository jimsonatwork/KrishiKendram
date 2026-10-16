import { OmitType, PartialType } from '@nestjs/mapped-types';

import { CreateLivestockDto } from './create-livestock.dto';

/** Ownership stays fixed to its farm during ordinary livestock updates. */
export class UpdateLivestockDto extends PartialType(
  OmitType(CreateLivestockDto, ['farmId'] as const),
) {}
