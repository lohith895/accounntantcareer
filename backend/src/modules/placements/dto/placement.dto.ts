import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class ReleaseOfferDto {
  @ApiProperty({ example: 4.2 })
  @IsNumber()
  @Min(0.5)
  offeredCtcLPA!: number;

  @ApiPropertyOptional({ example: 35000 })
  @IsOptional()
  @IsNumber()
  @Min(5000)
  offeredSalaryMonthly?: number;

  @ApiProperty({ example: '2026-12-01T00:00:00.000Z' })
  @IsDateString()
  dateOfJoining!: string;
}

export class DisputePlacementDto {
  @ApiProperty({ example: 'Candidate did not report on joining date' })
  @IsString()
  @MinLength(5)
  reason!: string;
}

export class VerifyPlacementDto {
  @ApiProperty({ enum: ['VERIFIED_SUCCESSFUL', 'CANDIDATE_DROPOUT'] })
  @IsIn(['VERIFIED_SUCCESSFUL', 'CANDIDATE_DROPOUT'])
  outcome!: 'VERIFIED_SUCCESSFUL' | 'CANDIDATE_DROPOUT';

  @ApiPropertyOptional({ example: 'Verified 7-day retention with employer' })
  @IsOptional()
  @IsString()
  notes?: string;
}
