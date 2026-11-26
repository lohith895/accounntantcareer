import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional, IsString, MinLength } from 'class-validator';

export enum ProgressEventType {
  EMPLOYER_CONTACTED = 'EMPLOYER_CONTACTED',
  REQUIREMENTS_CONFIRMED = 'REQUIREMENTS_CONFIRMED',
  CANDIDATE_CONTACTED = 'CANDIDATE_CONTACTED',
  CANDIDATE_SCREENED = 'CANDIDATE_SCREENED',
  INTERVIEW_SCHEDULED = 'INTERVIEW_SCHEDULED',
  EMPLOYER_FEEDBACK_RECORDED = 'EMPLOYER_FEEDBACK_RECORDED',
}

export class LogProgressDto {
  @ApiProperty({ enum: ProgressEventType })
  @IsEnum(ProgressEventType)
  type!: ProgressEventType;

  @ApiProperty({
    example: 'Spoke with Srinivasa Rao; confirmed Tally Prime and GST 3B requirements.',
  })
  @IsString()
  @MinLength(5)
  note!: string;
}

export class ReleaseVacancyDto {
  @ApiPropertyOptional({ example: 'Unable to source local Guntur candidates this week' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class ReassignVacancyDto {
  @ApiProperty({ example: '660000000000000000000001' })
  @IsMongoId()
  hrId!: string;

  @ApiProperty({ example: 'Previous HR inactive for 6 working days' })
  @IsString()
  @MinLength(5)
  reason!: string;
}
