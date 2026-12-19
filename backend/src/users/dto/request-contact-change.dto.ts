import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

export class RequestContactChangeDto {
  @IsIn(['EMAIL', 'MOBILE'])
  channel!: 'EMAIL' | 'MOBILE';

  @IsString()
  @MinLength(3)
  @MaxLength(254)
  value!: string;
}
