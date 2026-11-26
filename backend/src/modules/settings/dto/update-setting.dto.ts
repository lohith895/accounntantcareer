import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateSettingDto {
  @ApiProperty({ example: '299' })
  @IsString()
  @MinLength(1)
  value!: string;

  @ApiPropertyOptional({ example: 'One-time platform fee for unlimited job applications' })
  @IsOptional()
  @IsString()
  description?: string;
}
