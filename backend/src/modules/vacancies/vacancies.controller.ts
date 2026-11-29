import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '@common/decorators/public.decorator';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { PaginatedResult, PaginationQuery } from '@common/utils/pagination.util';
import {
  PublicVacancyFilter,
  VacanciesService,
} from './vacancies.service';
import { VacancyStatus } from './schemas/vacancy.schema';
import {
  CreateVacancyDto,
  UpdateVacancyDto,
  VacancyTransitionDto,
} from './dto/vacancy.dto';

@ApiTags('Vacancies')
@Controller()
export class VacanciesController {
  constructor(private readonly vacanciesService: VacanciesService) {}

  @Public()
  @Get('vacancies')
  @ApiOperation({ summary: 'List published vacancies with public filters' })
  async listPublic(
    @Query() query: PublicVacancyFilter,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    return this.vacanciesService.listPublic(query);
  }

  @Get('employers/me/vacancies')
  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'List all vacancies owned by authenticated employer' })
  async listMyVacancies(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQuery,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    return this.vacanciesService.listForEmployer(user, query);
  }

  @Public()
  @Get('vacancies/:id')
  @ApiOperation({ summary: 'Get vacancy details (contacts shown to owner/Admin only)' })
  async getDetails(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.getDetails(id, user);
  }

  @Post('vacancies')
  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Create a new vacancy in DRAFT status' })
  async createDraft(
    @Body() dto: CreateVacancyDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.createDraft(dto, user);
  }

  @Patch('vacancies/:id')
  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Update a DRAFT vacancy (owner only)' })
  async updateDraft(
    @Param('id') id: string,
    @Body() dto: UpdateVacancyDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.updateDraft(id, dto, user);
  }

  @Post('vacancies/:id/submit')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Submit a DRAFT vacancy for Admin review' })
  async submit(
    @Param('id') id: string,
    @Body() dto: VacancyTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.submitByOwner(
      id,
      user,
      dto.comment,
      dto.autoPublish,
    );
  }

  @Post('vacancies/:id/review')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.VACANCY_APPROVE)
  @ApiOperation({ summary: 'Move vacancy to UNDER_REVIEW (Admin)' })
  async review(
    @Param('id') id: string,
    @Body() dto: VacancyTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.adminTransition(
      id,
      VacancyStatus.UNDER_REVIEW,
      user,
      dto.comment,
      req.ip,
      req.requestId,
    );
  }

  @Post('vacancies/:id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.VACANCY_APPROVE)
  @ApiOperation({ summary: 'Approve vacancy (Admin)' })
  async approve(
    @Param('id') id: string,
    @Body() dto: VacancyTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.adminTransition(
      id,
      VacancyStatus.APPROVED,
      user,
      dto.comment,
      req.ip,
      req.requestId,
    );
  }

  @Post('vacancies/:id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.VACANCY_APPROVE)
  @ApiOperation({ summary: 'Reject vacancy (Admin)' })
  async reject(
    @Param('id') id: string,
    @Body() dto: VacancyTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.adminTransition(
      id,
      VacancyStatus.REJECTED,
      user,
      dto.comment,
      req.ip,
      req.requestId,
    );
  }

  @Post('vacancies/:id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.VACANCY_APPROVE)
  @ApiOperation({ summary: 'Publish an APPROVED vacancy (Admin)' })
  async publish(
    @Param('id') id: string,
    @Body() dto: VacancyTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.adminTransition(
      id,
      VacancyStatus.PUBLISHED,
      user,
      dto.comment,
      req.ip,
      req.requestId,
    );
  }

  @Post('vacancies/:id/hold')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.VACANCY_APPROVE)
  @ApiOperation({ summary: 'Put vacancy ON_HOLD (Admin)' })
  async hold(
    @Param('id') id: string,
    @Body() dto: VacancyTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.adminTransition(
      id,
      VacancyStatus.ON_HOLD,
      user,
      dto.comment,
      req.ip,
      req.requestId,
    );
  }

  @Post('vacancies/:id/close')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.VACANCY_APPROVE)
  @ApiOperation({ summary: 'Close vacancy (Admin)' })
  async close(
    @Param('id') id: string,
    @Body() dto: VacancyTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.adminTransition(
      id,
      VacancyStatus.CLOSED,
      user,
      dto.comment,
      req.ip,
      req.requestId,
    );
  }

  @Post('vacancies/:id/expire')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.VACANCY_APPROVE)
  @ApiOperation({ summary: 'Expire a published vacancy (Admin)' })
  async expire(
    @Param('id') id: string,
    @Body() dto: VacancyTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.vacanciesService.adminTransition(
      id,
      VacancyStatus.EXPIRED,
      user,
      dto.comment,
      req.ip,
      req.requestId,
    );
  }

  @Get('vacancies/:id/history')
  @ApiBearerAuth()
  @Roles(Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Get vacancy transition history (owner or Admin)' })
  async history(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    return this.vacanciesService.getHistory(id, user);
  }
}
