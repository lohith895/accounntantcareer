import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '@common/decorators/public.decorator';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { AssessmentsService } from './assessments.service';
import {
  CreateTemplateDto,
  CreateTemplateVersionDto,
  ManualGradeDto,
  SaveAnswerDto,
} from './dto/assessment.dto';

@ApiTags('Assessments')
@Controller()
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Public()
  @Get('assessment-categories')
  @ApiOperation({ summary: 'List assessment categories' })
  async listCategories(): Promise<{ data: Record<string, unknown>[] }> {
    return this.assessmentsService.listCategories();
  }

  @Get('assessment-templates')
  @ApiBearerAuth()
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.ADMIN)
  @ApiOperation({ summary: 'List active assessment templates' })
  async listTemplates(): Promise<{ data: Record<string, unknown>[] }> {
    return this.assessmentsService.listTemplates();
  }

  @Get('admin/assessment-templates')
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'List assessment templates (Admin)' })
  async adminListTemplates(): Promise<{ data: Record<string, unknown>[] }> {
    return this.assessmentsService.listTemplates();
  }

  @Post('admin/assessment-templates')
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Create an assessment template (Admin)' })
  async createTemplate(
    @Body() dto: CreateTemplateDto,
  ): Promise<Record<string, unknown>> {
    return this.assessmentsService.createTemplate(dto);
  }

  @Post('admin/assessment-templates/:id/versions')
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Create a frozen assessment template version (Admin)' })
  async createVersion(
    @Param('id') id: string,
    @Body() dto: CreateTemplateVersionDto,
  ): Promise<Record<string, unknown>> {
    return this.assessmentsService.createTemplateVersion(id, dto);
  }

  @Post('assessments/:templateId/attempts')
  @ApiBearerAuth()
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Start a timed assessment attempt (Applicant)' })
  async startAttempt(
    @Param('templateId') templateId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.assessmentsService.startAttempt(templateId, user);
  }

  @Get('attempts/:id')
  @ApiBearerAuth()
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.ADMIN)
  @ApiOperation({ summary: 'Get attempt details (answer keys stripped for applicants)' })
  async getAttempt(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.assessmentsService.getAttempt(id, user);
  }

  @Put('attempts/:id/answers/:qid')
  @ApiBearerAuth()
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Autosave an answer before server deadline' })
  async saveAnswer(
    @Param('id') id: string,
    @Param('qid') qid: string,
    @Body() dto: SaveAnswerDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.assessmentsService.saveAnswer(id, qid, dto, user);
  }

  @Post('attempts/:id/submit')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Submit attempt and auto-score objective questions' })
  async submit(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.assessmentsService.submitAttempt(id, user, false);
  }

  @Post('attempts/:id/manual-grade')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.HR_RECRUITER, Role.ADMIN)
  @ApiOperation({ summary: 'Manually grade subjective/practical questions (HR/Admin)' })
  async manualGrade(
    @Param('id') id: string,
    @Body() dto: ManualGradeDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.assessmentsService.manualGrade(id, dto, user);
  }
}
