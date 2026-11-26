import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { PaginatedResult, PaginationQuery } from '@common/utils/pagination.util';
import { PresignedUploadResult } from '@common/storage/storage.service';
import { HrService } from './hr.service';
import {
  AdminHrActionDto,
  RequestIdProofUploadDto,
  UpdateHrAvailabilityDto,
  UpdateHrBankDto,
  UpdateHrProfileDto,
} from './dto/hr.dto';

@ApiTags('HR Onboarding')
@ApiBearerAuth()
@Controller()
export class HrController {
  constructor(private readonly hrService: HrService) {}

  @Get('hr/me')
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Get authenticated HR recruiter profile' })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<Record<string, unknown>> {
    return this.hrService.getMe(user.userId);
  }

  @Patch('hr/me')
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Update authenticated HR recruiter profile' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateHrProfileDto,
  ): Promise<Record<string, unknown>> {
    return this.hrService.updateMe(user.userId, dto);
  }

  @Post('hr/me/id-proof')
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Get pre-signed MinIO URL for HR ID proof upload' })
  async uploadIdProof(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RequestIdProofUploadDto,
  ): Promise<PresignedUploadResult> {
    return this.hrService.createIdProofUploadUrl(user.userId, dto);
  }

  @Patch('hr/me/bank')
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Update HR bank details & PAN (AES-256-GCM encrypted)' })
  async updateBank(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateHrBankDto,
  ): Promise<Record<string, unknown>> {
    return this.hrService.updateBankDetails(user.userId, dto);
  }

  @Put('hr/me/availability')
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Update HR working hours availability' })
  async updateAvailability(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateHrAvailabilityDto,
  ): Promise<Record<string, unknown>> {
    return this.hrService.updateAvailability(user.userId, dto);
  }

  @Get('admin/hr')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.HR_APPROVE)
  @ApiOperation({ summary: 'List HR recruiters (Admin with hr.approve)' })
  async adminList(
    @Query() query: PaginationQuery,
    @Query('filter') filter?: Record<string, string>,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    return this.hrService.listForAdmin({
      ...query,
      approvalStatus: filter?.approvalStatus,
    });
  }

  @Post('admin/hr/:id/approve')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.HR_APPROVE)
  @ApiOperation({ summary: 'Approve HR recruiter (Admin with hr.approve)' })
  async approve(
    @Param('id') id: string,
    @Body() dto: AdminHrActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.hrService.setApprovalStatus(
      id,
      'APPROVED',
      user,
      dto.reason,
      req.ip,
      req.requestId,
    );
  }

  @Post('admin/hr/:id/reject')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.HR_APPROVE)
  @ApiOperation({ summary: 'Reject HR recruiter (Admin with hr.approve)' })
  async reject(
    @Param('id') id: string,
    @Body() dto: AdminHrActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.hrService.setApprovalStatus(
      id,
      'REJECTED',
      user,
      dto.reason,
      req.ip,
      req.requestId,
    );
  }

  @Post('admin/hr/:id/suspend')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.HR_APPROVE)
  @ApiOperation({ summary: 'Suspend HR recruiter (Admin with hr.approve)' })
  async suspend(
    @Param('id') id: string,
    @Body() dto: AdminHrActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.hrService.setApprovalStatus(
      id,
      'SUSPENDED',
      user,
      dto.reason,
      req.ip,
      req.requestId,
    );
  }
}
