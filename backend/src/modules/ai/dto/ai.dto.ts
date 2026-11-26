import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsObject, IsOptional, IsString, MinLength } from 'class-validator';

export class ReviewAiEvaluationDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  approve!: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  edits?: Record<string, unknown>;
}

export class ClarificationDto {
  @ApiProperty({ example: 'Please review my GSTR-2B reconciliation calculation.' })
  @IsString()
  @MinLength(10)
  message!: string;

  @ApiPropertyOptional({ enum: ['CLARIFICATION', 'RETAKE'], default: 'CLARIFICATION' })
  @IsOptional()
  @IsIn(['CLARIFICATION', 'RETAKE'])
  type?: 'CLARIFICATION' | 'RETAKE';
}

export class EnhanceDescriptionDto {
  @ApiPropertyOptional({ example: 'Keep tone formal and concise.' })
  @IsOptional()
  @IsString()
  guidance?: string;
}
