import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Idempotent } from '@common/decorators/idempotent.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { AllocationService } from './allocation.service';
import {
  LogProgressDto,
  ReassignVacancyDto,
  ReleaseVacancyDto,
} from './dto/allocation.dto';

@ApiTags('Vacancy Allocation')
@ApiBearerAuth()
@Controller()
export class AllocationController {
  constructor(private readonly allocationService: AllocationService) {}

  @Post('vacancies/:id/accept')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER)
  @Idempotent()
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Claim a published vacancy atomically (HR Recruiter)' })
  async accept(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.allocationService.acceptVacancy(id, user);
  }

  @Get('hr/me/offers')
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'List eligible published vacancies and fair-queue offers' })
  async getMyOffers(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.allocationService.getMyOffers(user);
  }

  @Get('hr/me/vacancies')
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'List HR assigned vacancies with employer contacts unlocked' })
  async getMyVacancies(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: Record<string, unknown>[] }> {
    return this.allocationService.getMyVacancies(user);
  }

  @Post('vacancies/:id/release')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Release an assigned vacancy back to the pool' })
  async release(
    @Param('id') id: string,
    @Body() dto: ReleaseVacancyDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.allocationService.releaseVacancy(id, user, dto.reason);
  }

  @Post('vacancies/:id/progress')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Log HR recruitment progress on an assigned vacancy' })
  async logProgress(
    @Param('id') id: string,
    @Body() dto: LogProgressDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.allocationService.logProgress(id, user, dto);
  }

  @Post('allocation-offers/:offerId/accept')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Accept an exclusive fair-queue offer' })
  async acceptOffer(
    @Param('offerId') offerId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.allocationService.acceptOffer(offerId, user);
  }

  @Post('allocation-offers/:offerId/decline')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Decline an exclusive fair-queue offer' })
  async declineOffer(
    @Param('offerId') offerId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.allocationService.declineOffer(offerId, user);
  }

  @Get('admin/allocation/queue')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.ALLOCATION_OVERRIDE)
  @ApiOperation({ summary: 'View fair-queue offers, unclaimed vacancies, and inactivity cases' })
  async getAdminQueue(): Promise<Record<string, unknown>> {
    return this.allocationService.getAdminQueue();
  }

  @Get('vacancies/:id/allocation-history')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.ALLOCATION_OVERRIDE)
  @ApiOperation({ summary: 'Get allocation events and assignment history for a vacancy' })
  async getAllocationHistory(
    @Param('id') id: string,
  ): Promise<Record<string, unknown>> {
    return this.allocationService.getAllocationHistory(id);
  }

  @Post('admin/vacancies/:id/reassign')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.ALLOCATION_OVERRIDE)
  @ApiOperation({ summary: 'Force-reassign vacancy to another approved HR (Admin)' })
  async reassign(
    @Param('id') id: string,
    @Body() dto: ReassignVacancyDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.allocationService.adminReassign(
      id,
      dto,
      user,
      req.ip,
      req.requestId,
    );
  }
}
