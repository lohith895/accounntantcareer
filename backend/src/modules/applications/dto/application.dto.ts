import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { ApplicationStatus } from '../schemas/application.schema';

export class CreateApplicationDto {
  @ApiProperty({ example: '660000000000000000000001' })
  @IsMongoId()
  vacancyId!: string;
}

export class TransitionApplicationDto {
  @ApiProperty({ enum: ApplicationStatus })
  @IsEnum(ApplicationStatus)
  to!: ApplicationStatus;

  @ApiPropertyOptional({ example: 'Shortlisted after Tally practical check' })
  @IsOptional()
  @IsString()
  comment?: string;
}

export class WithdrawApplicationDto {
  @ApiPropertyOptional({ example: 'Accepted another offer' })
  @IsOptional()
  @IsString()
  comment?: string;
}

export class ScreeningDto {
  @ApiProperty({ enum: ['PASS', 'HOLD', 'REJECT'] })
  @IsEnum(['PASS', 'HOLD', 'REJECT'])
  outcome!: 'PASS' | 'HOLD' | 'REJECT';

  @ApiProperty({
    example: 'Verified Tally Prime voucher entry, GSTR-3B reconciliation, and BRS.',
  })
  @IsString()
  @MinLength(10)
  notes!: string;

  @ApiProperty({ example: ['Tally Prime', 'GSTR-3B'] })
  @IsArray()
  @IsString({ each: true })
  skillsVerified!: string[];
}

export class EmployerFeedbackDto {
  @ApiProperty({ example: 4, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiProperty({
    example: 'Strong practical GST knowledge; recommended for final round.',
  })
  @IsString()
  @MinLength(10)
  comment!: string;
}
