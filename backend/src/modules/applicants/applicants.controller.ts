import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { PresignedUploadResult } from '@common/storage/storage.service';
import { ApplicantsService } from './applicants.service';
import {
  ConfirmResumeUploadDto,
  RequestResumeUploadDto,
  UpdateApplicantDto,
} from './dto/applicant.dto';

@ApiTags('Applicants')
@ApiBearerAuth()
@Controller('applicants')
@Roles(Role.APPLICANT)
export class ApplicantsController {
  constructor(private readonly applicantsService: ApplicantsService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated applicant profile' })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<Record<string, unknown>> {
    return this.applicantsService.getMe(user.userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update applicant profile, education, experience, and skills' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateApplicantDto,
  ): Promise<Record<string, unknown>> {
    return this.applicantsService.updateMe(user.userId, dto);
  }

  @Post('me/resumes')
  @ApiOperation({ summary: 'Get pre-signed MinIO upload URL for resume (PDF/DOCX)' })
  async requestResume(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RequestResumeUploadDto,
  ): Promise<PresignedUploadResult> {
    return this.applicantsService.requestResumeUpload(user.userId, dto);
  }

  @Post('me/resumes/confirm')
  @ApiOperation({ summary: 'Verify uploaded resume in MinIO (<=5MB) and save metadata' })
  async confirmResume(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ConfirmResumeUploadDto,
  ): Promise<Record<string, unknown>> {
    return this.applicantsService.confirmResumeUpload(user.userId, dto);
  }
}
