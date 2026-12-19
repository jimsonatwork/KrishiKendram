import { OmitType, PartialType } from '@nestjs/mapped-types';

import { CreateLivestockDto } from './create-livestock.dto';

// A Livestock item remains attached to its originating Farm. Re-parenting
// requires a separately authorized transfer workflow.
export class UpdateLivestockDto extends PartialType(OmitType(CreateLivestockDto, ['farmId'] as const)) {}