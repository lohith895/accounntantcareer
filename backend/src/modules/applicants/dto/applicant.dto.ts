import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class EducationItemDto {
  @ApiProperty({ example: 'B.Com (Honours)' })
  @IsString()
  @MinLength(2)
  degree!: string;

  @ApiProperty({ example: 'Andhra University' })
  @IsString()
  @MinLength(2)
  institution!: string;

  @ApiProperty({ example: 2022 })
  @IsInt()
  @Min(1970)
  @Max(2030)
  year!: number;

  @ApiPropertyOptional({ example: '78%' })
  @IsOptional()
  @IsString()
  grade?: string;
}

export class ExperienceItemDto {
  @ApiProperty({ example: 'Sri Krishna Agro Pvt Ltd' })
  @IsString()
  @MinLength(2)
  companyName!: string;

  @ApiProperty({ example: 'Junior Accountant' })
  @IsString()
  @MinLength(2)
  roleTitle!: string;

  @ApiProperty({ example: '2023-01' })
  @IsString()
  startDate!: string;

  @ApiPropertyOptional({ example: '2025-12' })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;

  @ApiPropertyOptional({ example: 'Handled Tally Prime entries and GSTR-3B' })
  @IsOptional()
  @IsString()
  responsibilities?: string;
}

const SKILL_LEVELS = ['NONE', 'BEGINNER', 'INTERMEDIATE', 'EXPERT'] as const;

export class UpdateApplicantDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[6-9]\d{9}$/, { message: 'Invalid 10-digit Indian mobile number' })
  mobileNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currentState?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currentDistrict?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currentCity?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredDistricts?: string[];

  @ApiPropertyOptional({ enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT'] })
  @IsOptional()
  @IsEnum(['FULL_TIME', 'PART_TIME', 'CONTRACT'])
  preferredJobType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(45)
  totalExperienceYears?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  currentSalary?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  expectedSalary?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  highestQualification?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1970)
  @Max(2030)
  graduationYear?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  collegeUniversity?: string;

  @ApiPropertyOptional({ enum: SKILL_LEVELS })
  @IsOptional()
  @IsEnum(SKILL_LEVELS)
  tallyPrimeLevel?: string;

  @ApiPropertyOptional({ enum: SKILL_LEVELS })
  @IsOptional()
  @IsEnum(SKILL_LEVELS)
  gstKnowledgeLevel?: string;

  @ApiPropertyOptional({ enum: SKILL_LEVELS })
  @IsOptional()
  @IsEnum(SKILL_LEVELS)
  tdsKnowledgeLevel?: string;

  @ApiPropertyOptional({ enum: SKILL_LEVELS })
  @IsOptional()
  @IsEnum(SKILL_LEVELS)
  incomeTaxLevel?: string;

  @ApiPropertyOptional({ enum: SKILL_LEVELS })
  @IsOptional()
  @IsEnum(SKILL_LEVELS)
  excelLevel?: string;

  @ApiPropertyOptional({ enum: SKILL_LEVELS })
  @IsOptional()
  @IsEnum(SKILL_LEVELS)
  finalisationLevel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  erpMisLevel?: string;

  @ApiPropertyOptional({ type: [EducationItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => EducationItemDto)
  education?: EducationItemDto[];

  @ApiPropertyOptional({ type: [ExperienceItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ExperienceItemDto)
  experience?: ExperienceItemDto[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];
}

export class RequestResumeUploadDto {
  @ApiProperty({ example: 'anil-varma-resume.pdf' })
  @IsString()
  @MinLength(1)
  fileName!: string;

  @ApiProperty({
    example: 'application/pdf',
    enum: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
  })
  @IsEnum([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ])
  contentType!: string;
}

export class ConfirmResumeUploadDto {
  @ApiProperty({ example: 'resumes/123/uuid-anil-varma-resume.pdf' })
  @IsString()
  @MinLength(5)
  key!: string;

  @ApiProperty({ example: 'anil-varma-resume.pdf' })
  @IsString()
  @MinLength(1)
  fileName!: string;
}
