import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsMongoId, IsString, MinLength } from 'class-validator';

export class CreatePayoutBatchDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsMongoId({ each: true })
  commissionIds!: string[];
}

export class MarkPayoutPaidDto {
  @ApiProperty({ example: 'UTR-AXIS-20261125-001' })
  @IsString()
  @MinLength(3)
  reference!: string;
}

export class ReverseCommissionDto {
  @ApiProperty({ example: 'Candidate dropped out during audit verification' })
  @IsString()
  @MinLength(5)
  reason!: string;
}
