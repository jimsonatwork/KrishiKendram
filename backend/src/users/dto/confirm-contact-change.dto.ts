import { IsString, MaxLength, MinLength } from 'class-validator';

export class ConfirmContactChangeDto {
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  token!: string;
}
