import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { AiService } from './ai.service';
import {
  ClarificationDto,
  EnhanceDescriptionDto,
  ReviewAiEvaluationDto,
} from './dto/ai.dto';

@ApiTags('AI Evaluation')
@ApiBearerAuth()
@Controller()
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('attempts/:id/ai-evaluation')
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.ADMIN)
  @ApiOperation({ summary: 'List AI evaluations for an attempt (applicants see APPROVED only)' })
  async listForAttempt(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    return this.aiService.getAttemptEvaluations(id, user);
  }

  @Post('attempts/:id/ai-evaluation')
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.ADMIN)
  @ApiOperation({ summary: 'Queue an asynchronous AI evaluation for an attempt' })
  async queueEvaluation(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ queued: true; jobId: string }> {
    return this.aiService.queueEvaluation(id, user);
  }

  @Post('ai-evaluations/:id/review')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER, Role.ADMIN)
  @ApiOperation({ summary: 'Approve or reject AI evaluation report (HR/Admin)' })
  async review(
    @Param('id') id: string,
    @Body() dto: ReviewAiEvaluationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.aiService.reviewEvaluation(id, dto, user);
  }

  @Post('ai-evaluations/:id/clarification')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Request clarification on an AI evaluation (Applicant)' })
  async clarification(
    @Param('id') id: string,
    @Body() dto: ClarificationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.aiService.requestClarification(id, dto, user);
  }

  @Post('vacancies/:id/enhance-description')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Generate non-hallucinating JD enhancement suggestion (Employer)' })
  async enhanceDescription(
    @Param('id') id: string,
    @Body() dto: EnhanceDescriptionDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ suggestion: string; enhancedAiDescription: string; accepted: boolean }> {
    return this.aiService.enhanceVacancyDescription(id, user, dto.guidance);
  }
}
