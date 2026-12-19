import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const PRIVACY_CONSENT_PURPOSES = [
  'AI_ASSISTANCE',
  'CROSS_MODULE_DATA_SHARING',
  'ANALYTICS',
  'PROMOTIONAL_COMMUNICATIONS',
] as const;

export class SetPrivacyConsentDto {
  @IsIn(PRIVACY_CONSENT_PURPOSES)
  purpose!: (typeof PRIVACY_CONSENT_PURPOSES)[number];

  @IsBoolean()
  granted!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}
