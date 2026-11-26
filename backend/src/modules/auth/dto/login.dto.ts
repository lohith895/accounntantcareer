import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'anil.accountant@gmail.com' })
  @IsEmail({}, { message: 'Invalid email address' })
  email!: string;

  @ApiProperty({ example: 'Password@123' })
  @IsString()
  @MinLength(1, { message: 'Password is required' })
  password!: string;
}
