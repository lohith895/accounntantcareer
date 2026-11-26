import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { InterviewRoundType } from '../schemas/interview.schema';

export class ScheduleInterviewDto {
  @ApiProperty()
  @IsMongoId()
  applicationId!: string;

  @ApiProperty({
    enum: ['HR_SCREENING', 'PRACTICAL_TEST', 'EMPLOYER_ROUND', 'FINAL'],
  })
  @IsEnum(['HR_SCREENING', 'PRACTICAL_TEST', 'EMPLOYER_ROUND', 'FINAL'])
  roundType!: InterviewRoundType;

  @ApiProperty({ example: '2026-12-01T10:30:00.000Z' })
  @IsDateString()
  scheduledAt!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class RescheduleInterviewDto {
  @ApiProperty({ example: '2026-12-02T11:00:00.000Z' })
  @IsDateString()
  scheduledAt!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class AttendanceDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  attended!: boolean;
}

export class InterviewFeedbackDto {
  @ApiProperty({ example: 4, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiProperty({ example: 'Good practical Tally Prime and BRS understanding.' })
  @IsString()
  @MinLength(5)
  comment!: string;
}

export class InterviewConsentDto {
  @ApiProperty({ example: 'v1.0' })
  @IsString()
  textVersion!: string;
}

export class AddTranscriptDto {
  @ApiProperty({ example: 'I reconcile GSTR-2B with purchase register monthly in Tally Prime.' })
  @IsString()
  @MinLength(2)
  text!: string;
}

export class ProctorDisconnectDto {
  @ApiProperty({ example: 'TAB_OR_WINDOW_SWITCH' })
  @IsString()
  @MinLength(2)
  reason!: string;
}
