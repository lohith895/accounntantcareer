import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateHrProfileDto {
  @ApiPropertyOptional({ example: 5.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  totalRecruitmentExpYears?: number;

  @ApiPropertyOptional({ example: 4.0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  accountingHiringExpYears?: number;

  @ApiPropertyOptional({
    enum: ['FREELANCE', 'WORKING_PROFESSIONAL', 'JOB_SEEKER'],
  })
  @IsOptional()
  @IsEnum(['FREELANCE', 'WORKING_PROFESSIONAL', 'JOB_SEEKER'])
  currentEmploymentStatus?: string;

  @ApiPropertyOptional({
    enum: ['FULL_TIME', 'PART_TIME_EVENING', 'WEEKENDS'],
  })
  @IsOptional()
  @IsEnum(['FULL_TIME', 'PART_TIME_EVENING', 'WEEKENDS'])
  workingHoursAvailability?: string;

  @ApiPropertyOptional({ example: 'Telugu, English, Hindi' })
  @IsOptional()
  @IsString()
  languagesSpoken?: string;
}

export class UpdateHrBankDto {
  @ApiProperty({ example: 'Ramesh Kumar K' })
  @IsString()
  @MinLength(2)
  bankAccountName!: string;

  @ApiProperty({ example: '50100234567890' })
  @IsString()
  @Matches(/^\d{9,18}$/, { message: 'Bank account number must be 9 to 18 digits' })
  bankAccountNumber!: string;

  @ApiProperty({ example: 'HDFC0001234' })
  @IsString()
  @Matches(/^[A-Z]{4}0[A-Z0-9]{6}$/, { message: 'Invalid IFSC code format' })
  bankIfsc!: string;

  @ApiProperty({ example: 'ABCDE1234F' })
  @IsString()
  @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, { message: 'Invalid PAN format' })
  panNumber!: string;
}

export class UpdateHrAvailabilityDto {
  @ApiProperty({ enum: ['FULL_TIME', 'PART_TIME_EVENING', 'WEEKENDS'] })
  @IsEnum(['FULL_TIME', 'PART_TIME_EVENING', 'WEEKENDS'])
  workingHoursAvailability!: string;
}

export class RequestIdProofUploadDto {
  @ApiProperty({ example: 'AADHAAR' })
  @IsString()
  @MinLength(2)
  idProofType!: string;

  @ApiProperty({ example: 'aadhaar-front.pdf' })
  @IsString()
  @MinLength(1)
  fileName!: string;

  @ApiProperty({ example: 'application/pdf' })
  @IsString()
  @MinLength(3)
  contentType!: string;
}

export class AdminHrActionDto {
  @ApiPropertyOptional({ example: 'KYC and recruitment experience verified' })
  @IsOptional()
  @IsString()
  reason?: string;
}
