import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { PaginatedResult, PaginationQuery } from '@common/utils/pagination.util';
import { ApplicationsService } from './applications.service';
import {
  CreateApplicationDto,
  EmployerFeedbackDto,
  ScreeningDto,
  TransitionApplicationDto,
  WithdrawApplicationDto,
} from './dto/application.dto';

@ApiTags('Applications & Screening')
@ApiBearerAuth()
@Controller()
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post('applications')
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Submit application for a vacancy (requires active ₹299 entitlement)' })
  async apply(
    @Body() dto: CreateApplicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.applicationsService.apply(dto, user);
  }

  @Get('applicants/me/applications')
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'List authenticated applicant own applications' })
  async listMyApplications(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQuery,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    return this.applicationsService.listScoped(user, query);
  }

  @Get('applications')
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'List applications scoped by caller role' })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQuery,
    @Query('vacancyId') vacancyId?: string,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    return this.applicationsService.listScoped(user, { ...query, vacancyId });
  }

  @Get('applications/:id')
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Get single application (visibility-scoped)' })
  async getOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.applicationsService.getByIdScoped(id, user);
  }

  @Get('applications/:id/history')
  @Roles(Role.APPLICANT, Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Get application status history' })
  async history(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    return this.applicationsService.getHistoryScoped(id, user);
  }

  @Post('applications/:id/transition')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Transition application status (validated against role table)' })
  async transition(
    @Param('id') id: string,
    @Body() dto: TransitionApplicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.applicationsService.transition(id, dto, user);
  }

  @Post('applications/:id/withdraw')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Withdraw own application' })
  async withdraw(
    @Param('id') id: string,
    @Body() dto: WithdrawApplicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.applicationsService.withdraw(id, user, dto.comment);
  }

  @Post('applications/:id/screening')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Record HR screening evaluation (owning HR)' })
  async screening(
    @Param('id') id: string,
    @Body() dto: ScreeningDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.applicationsService.recordScreening(id, dto, user);
  }

  @Post('applications/:id/share')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Share screened application with employer (owning HR)' })
  async share(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.applicationsService.shareWithEmployer(id, user);
  }

  @Post('applications/:id/employer-feedback')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Record employer interview feedback on shared application' })
  async employerFeedback(
    @Param('id') id: string,
    @Body() dto: EmployerFeedbackDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.applicationsService.recordEmployerFeedback(id, dto, user);
  }
}
