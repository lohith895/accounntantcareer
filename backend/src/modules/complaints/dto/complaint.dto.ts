import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateComplaintDto {
  @ApiProperty({ example: 'Delayed interview feedback' })
  @IsString()
  @MinLength(4)
  subject!: string;

  @ApiProperty({ example: 'The employer has not updated status after final round.' })
  @IsString()
  @MinLength(10)
  description!: string;
}

export class ResolveComplaintDto {
  @ApiProperty({ enum: ['RESOLVED', 'DISMISSED'] })
  @IsIn(['RESOLVED', 'DISMISSED'])
  status!: 'RESOLVED' | 'DISMISSED';

  @ApiPropertyOptional({ example: 'Follow-up completed with employer' })
  @IsOptional()
  @IsString()
  resolutionNotes?: string;
}
