import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { PaginatedResult, PaginationQuery } from '@common/utils/pagination.util';
import { PresignedUploadResult } from '@common/storage/storage.service';
import { EmployerWithContact, EmployersService } from './employers.service';
import {
  AdminEmployerActionDto,
  RequestDocumentUploadDto,
  UpdateEmployerDto,
} from './dto/employer.dto';

@ApiTags('Employers')
@ApiBearerAuth()
@Controller()
export class EmployersController {
  constructor(private readonly employersService: EmployersService) {}

  @Get('employers/me')
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Get authenticated employer profile and contacts' })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<EmployerWithContact> {
    return this.employersService.getByUserId(user.userId);
  }

  @Patch('employers/me')
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Update authenticated employer profile and contacts' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateEmployerDto,
  ): Promise<EmployerWithContact> {
    return this.employersService.updateMe(user.userId, dto);
  }

  @Post('employers/me/documents')
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Get pre-signed MinIO URL for employer document upload' })
  async uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RequestDocumentUploadDto,
  ): Promise<PresignedUploadResult> {
    return this.employersService.createDocumentUploadUrl(user.userId, dto);
  }

  @Get('admin/employers')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'List employers (Admin)' })
  async adminList(
    @Query() query: PaginationQuery,
    @Query('filter') filter?: Record<string, string>,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    return this.employersService.listForAdmin({
      ...query,
      verificationStatus: filter?.verificationStatus,
    });
  }

  @Post('admin/employers/:id/verify')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'Verify an employer (Admin)' })
  async verify(
    @Param('id') id: string,
    @Body() dto: AdminEmployerActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.employersService.setVerificationStatus(
      id,
      'VERIFIED',
      user,
      dto.reason,
      req.ip,
      req.requestId,
    );
  }

  @Post('admin/employers/:id/reject')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'Reject an employer (Admin)' })
  async reject(
    @Param('id') id: string,
    @Body() dto: AdminEmployerActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.employersService.setVerificationStatus(
      id,
      'REJECTED',
      user,
      dto.reason,
      req.ip,
      req.requestId,
    );
  }

  @Post('admin/employers/:id/suspend')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'Suspend an employer (Admin)' })
  async suspend(
    @Param('id') id: string,
    @Body() dto: AdminEmployerActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.employersService.setVerificationStatus(
      id,
      'SUSPENDED',
      user,
      dto.reason,
      req.ip,
      req.requestId,
    );
  }
}
