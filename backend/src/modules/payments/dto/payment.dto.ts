import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class VerifyPaymentDto {
  @ApiProperty({ example: 'order_123456' })
  @IsString()
  @MinLength(3)
  orderId!: string;

  @ApiProperty({ example: 'pay_123456' })
  @IsString()
  @MinLength(3)
  paymentId!: string;

  @ApiProperty({ example: 'hmac_sha256_hex' })
  @IsString()
  @MinLength(10)
  signature!: string;
}

export class RefundPaymentDto {
  @ApiPropertyOptional({ example: 'Duplicate charge refunded by Admin' })
  @IsOptional()
  @IsString()
  reason?: string;
}
