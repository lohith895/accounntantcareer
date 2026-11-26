import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsString, Matches, MinLength } from 'class-validator';
import { Role } from '@common/constants/roles';

export enum RegisterableRole {
  APPLICANT = Role.APPLICANT,
  EMPLOYER = Role.EMPLOYER,
  HR_RECRUITER = Role.HR_RECRUITER,
}

export class RegisterDto {
  @ApiProperty({ example: 'Anil Varma' })
  @IsString()
  @MinLength(2, { message: 'Full name must be at least 2 characters' })
  fullName!: string;

  @ApiProperty({ example: 'anil.accountant@gmail.com' })
  @IsEmail({}, { message: 'Invalid email address' })
  email!: string;

  @ApiProperty({ example: '9848066666' })
  @Matches(/^[6-9]\d{9}$/, {
    message: 'Please enter a valid 10-digit Indian mobile number',
  })
  phone!: string;

  @ApiProperty({ example: 'Password@123' })
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password!: string;

  @ApiProperty({ enum: RegisterableRole, example: RegisterableRole.APPLICANT })
  @IsEnum(RegisterableRole, {
    message: 'Role must be APPLICANT, EMPLOYER, or HR_RECRUITER',
  })
  role!: RegisterableRole;
}
