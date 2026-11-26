import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { QuestionType } from '../schemas/assessment-template-version.schema';

export class CreateTemplateDto {
  @ApiProperty({ example: 'Tally Prime Practical Proficiency' })
  @IsString()
  @MinLength(3)
  title!: string;

  @ApiProperty({ example: 'TALLY_PRIME' })
  @IsString()
  @MinLength(2)
  categoryCode!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class QuestionDto {
  @ApiProperty({ example: 'q1' })
  @IsString()
  id!: string;

  @ApiProperty({
    enum: [
      'MCQ',
      'MULTI_SELECT',
      'TRUE_FALSE',
      'NUMERICAL',
      'WRITTEN',
      'PRACTICAL',
      'FILE_UPLOAD',
    ],
  })
  @IsEnum([
    'MCQ',
    'MULTI_SELECT',
    'TRUE_FALSE',
    'NUMERICAL',
    'WRITTEN',
    'PRACTICAL',
    'FILE_UPLOAD',
  ])
  type!: QuestionType;

  @ApiProperty()
  @IsString()
  @MinLength(5)
  prompt!: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  answerKey?: string | string[] | number | boolean;

  @ApiPropertyOptional({ example: 0.01 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  tolerance?: number;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(1)
  maxMarks!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rubric?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  modelAnswer?: string;
}

export class RetakePolicyDto {
  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(1)
  maxAttempts!: number;

  @ApiProperty({ example: 24 })
  @IsInt()
  @Min(0)
  cooldownHours!: number;
}

export class CreateTemplateVersionDto {
  @ApiProperty({ type: [QuestionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => QuestionDto)
  questions!: QuestionDto[];

  @ApiProperty({ example: 30 })
  @IsInt()
  @Min(1)
  @Max(180)
  durationMinutes!: number;

  @ApiPropertyOptional({ example: 0.25 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  negativeMarking?: number;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(1)
  randomCount!: number;

  @ApiProperty({ example: 60 })
  @IsNumber()
  @Min(1)
  @Max(100)
  passPercent!: number;

  @ApiPropertyOptional({ type: RetakePolicyDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RetakePolicyDto)
  retakePolicy?: RetakePolicyDto;
}

export class SaveAnswerDto {
  @ApiPropertyOptional()
  @IsOptional()
  value?: unknown;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fileKey?: string;
}

export class ManualGradeItemDto {
  @ApiProperty({ example: 'q3' })
  @IsString()
  questionId!: string;

  @ApiProperty({ example: 8 })
  @IsNumber()
  @Min(0)
  score!: number;
}

export class ManualGradeDto {
  @ApiProperty({ type: [ManualGradeItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ManualGradeItemDto)
  grades!: ManualGradeItemDto[];
}
