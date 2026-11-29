import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class CreateVacancyDto {
  @ApiProperty({ example: 'Senior Accountant — Tally Prime & GST' })
  @IsString()
  @MinLength(3)
  jobTitle!: string;

  @ApiProperty({ example: 'Senior Accountant' })
  @IsString()
  @MinLength(2)
  category!: string;

  @ApiProperty({ example: 'Andhra Pradesh' })
  @IsString()
  @MinLength(2)
  state!: string;

  @ApiProperty({ example: 'Guntur' })
  @IsString()
  @MinLength(2)
  district!: string;

  @ApiProperty({ example: 'Autonagar' })
  @IsString()
  @MinLength(2)
  cityArea!: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  vacanciesCount?: number;

  @ApiProperty({ example: 3.6 })
  @IsNumber()
  @Min(0.5)
  salaryMinLPA!: number;

  @ApiProperty({ example: 5.4 })
  @IsNumber()
  @Min(0.5)
  salaryMaxLPA!: number;

  @ApiPropertyOptional({ enum: ['ANNUAL', 'MONTHLY'], default: 'ANNUAL' })
  @IsOptional()
  @IsEnum(['ANNUAL', 'MONTHLY'])
  salaryPeriod?: string;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minExperienceYears?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxExperienceYears?: number;

  @ApiProperty({ example: 'B.Com (Bachelor of Commerce)' })
  @IsString()
  @MinLength(2)
  requiredQualification!: string;

  @ApiProperty({ example: ['GST 3B Filing', 'Balance Sheet Finalization'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  accountingSkills!: string[];

  @ApiProperty({ example: ['Tally Prime', 'Advanced MS Excel'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  softwareRequirements!: string[];

  @ApiProperty({ example: 'Handle day-to-day Tally Prime entries, GSTR-1/3B filing, and BRS.' })
  @IsString()
  @MinLength(20)
  rawDescription!: string;

  @ApiPropertyOptional({ example: ['Monthly GSTR-3B reconciliation', 'Bank reconciliation'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  responsibilities?: string[];

  @ApiPropertyOptional({ example: '9:30 AM - 6:30 PM' })
  @IsOptional()
  @IsString()
  workingHours?: string;

  @ApiPropertyOptional({ example: 'Sunday' })
  @IsOptional()
  @IsString()
  weeklyHolidays?: string;

  @ApiPropertyOptional({ enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT'], default: 'FULL_TIME' })
  @IsOptional()
  @IsEnum(['FULL_TIME', 'PART_TIME', 'CONTRACT'])
  employmentType?: string;

  @ApiPropertyOptional({ enum: ['IMMEDIATE', '15_DAYS', '30_DAYS'], default: 'IMMEDIATE' })
  @IsOptional()
  @IsEnum(['IMMEDIATE', '15_DAYS', '30_DAYS'])
  joiningRequirement?: string;
}

export class UpdateVacancyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  jobTitle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  district?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cityArea?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  vacanciesCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  salaryMinLPA?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  salaryMaxLPA?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  minExperienceYears?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxExperienceYears?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  requiredQualification?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  accountingSkills?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  softwareRequirements?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(20)
  rawDescription?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  responsibilities?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(['FULL_TIME', 'PART_TIME', 'CONTRACT'])
  employmentType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(['IMMEDIATE', '15_DAYS', '30_DAYS'])
  joiningRequirement?: string;
}

export class VacancyTransitionDto {
  @ApiPropertyOptional({ example: 'Verified salary and job description' })
  @IsOptional()
  @IsString()
  comment?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  autoPublish?: boolean;
}
