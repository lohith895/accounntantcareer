import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsString, Length, MinLength } from 'class-validator';
import { OtpPurpose } from '../schemas/otp-verification.schema';

export class SendOtpDto {
  @ApiProperty({ example: 'anil.accountant@gmail.com' })
  @IsEmail({}, { message: 'Valid email is required' })
  identifier!: string;

  @ApiProperty({ enum: ['LOGIN', 'REGISTER', 'PASSWORD_RESET'], example: 'LOGIN' })
  @IsEnum(['LOGIN', 'REGISTER', 'PASSWORD_RESET'])
  purpose!: OtpPurpose;
}

export class VerifyOtpDto {
  @ApiProperty({ example: 'anil.accountant@gmail.com' })
  @IsEmail()
  identifier!: string;

  @ApiProperty({ enum: ['LOGIN', 'REGISTER', 'PASSWORD_RESET'], example: 'LOGIN' })
  @IsEnum(['LOGIN', 'REGISTER', 'PASSWORD_RESET'])
  purpose!: OtpPurpose;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp!: string;
}

export class PasswordResetRequestDto {
  @ApiProperty({ example: 'anil.accountant@gmail.com' })
  @IsEmail()
  email!: string;
}

export class PasswordResetConfirmDto {
  @ApiProperty({ example: 'anil.accountant@gmail.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp!: string;

  @ApiProperty({ example: 'NewPassword@123' })
  @IsString()
  @MinLength(6)
  newPassword!: string;
}
