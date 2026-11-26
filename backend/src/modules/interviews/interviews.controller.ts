import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '@common/decorators/public.decorator';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { InterviewsService } from './interviews.service';
import {
  AttendanceDto,
  AddTranscriptDto,
  InterviewConsentDto,
  InterviewFeedbackDto,
  ProctorDisconnectDto,
  RescheduleInterviewDto,
  ScheduleInterviewDto,
} from './dto/interview.dto';

@ApiTags('Interviews')
@Controller()
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post('interviews')
  @ApiBearerAuth()
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Schedule a LiveKit interview round' })
  async schedule(
    @Body() dto: ScheduleInterviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.interviewsService.schedule(dto, user);
  }

  @Get('interviews')
  @ApiBearerAuth()
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'List interviews for current participant (or all for Admin)' })
  async listForActor(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    return this.interviewsService.listForActor(user);
  }

  @Get('interviews/:id')
  @ApiBearerAuth()
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Get interview room details (participants/Admin)' })
  async getDetails(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.interviewsService.getDetails(id, user);
  }

  @Patch('interviews/:id')
  @ApiBearerAuth()
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Reschedule interview' })
  async reschedule(
    @Param('id') id: string,
    @Body() dto: RescheduleInterviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.interviewsService.reschedule(id, dto, user);
  }

  @Post('interviews/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Cancel interview' })
  async cancel(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.interviewsService.cancel(id, user);
  }

  @Post('interviews/:id/attendance')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Mark participant attendance' })
  async attendance(
    @Param('id') id: string,
    @Body() dto: AttendanceDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.interviewsService.markAttendance(id, dto, user);
  }

  @Post('interviews/:id/feedback')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Record interview feedback' })
  async feedback(
    @Param('id') id: string,
    @Body() dto: InterviewFeedbackDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.interviewsService.addFeedback(id, dto, user);
  }

  @Post('interviews/:id/consent')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER)
  @ApiOperation({ summary: 'Record participant consent for video recording' })
  async consent(
    @Param('id') id: string,
    @Body() dto: InterviewConsentDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.interviewsService.recordConsent(id, dto, user, req.ip);
  }

  @Post('interviews/:id/join-token')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER)
  @ApiOperation({ summary: 'Issue participant-scoped LiveKit JWT join token' })
  async joinToken(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{
    token: string;
    roomName: string;
    livekitUrl: string;
    recordingEnabled: boolean;
  }> {
    return this.interviewsService.getJoinToken(id, user);
  }

  @Post('interviews/:id/recording/start')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Start LiveKit RoomComposite Egress (requires all consents)' })
  async startRecording(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ egressId: string; objectKey: string }> {
    return this.interviewsService.startRecording(id, user);
  }

  @Post('interviews/:id/transcript')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Append spoken/typed interview transcript turn' })
  async addTranscript(
    @Param('id') id: string,
    @Body() dto: AddTranscriptDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ count: number }> {
    return this.interviewsService.addTranscript(id, dto, user);
  }

  @Post('interviews/:id/proctor-disconnect')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Record proctoring tab/window switch disconnect' })
  async proctorDisconnect(
    @Param('id') id: string,
    @Body() dto: ProctorDisconnectDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<{ disconnected: true }> {
    return this.interviewsService.recordProctorDisconnect(
      id,
      dto,
      user,
      req.ip,
      req.requestId,
    );
  }

  @Post('interviews/:id/ai-report')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Generate detailed AI interview authenticity & performance report for HR' })
  async generateAiReport(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.interviewsService.generateAiInterviewReport(id, user);
  }

  @Public()
  @Post('webhooks/livekit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle LiveKit egress_ended webhook' })
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('authorization') authHeader: string | undefined,
  ): Promise<{ status: string }> {
    return this.interviewsService.handleLiveKitWebhook(req.rawBody, authHeader);
  }

  @Get('interviews/:id/recordings/:rid/url')
  @ApiBearerAuth()
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Get 5-minute pre-signed URL for interview recording (audited)' })
  async getRecordingUrl(
    @Param('id') id: string,
    @Param('rid') rid: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<{ url: string; expiresInSeconds: number }> {
    return this.interviewsService.getRecordingSignedUrl(
      id,
      rid,
      user,
      req.ip,
      req.requestId,
    );
  }
}
