import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Idempotent } from '@common/decorators/idempotent.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { CommissionsService } from './commissions.service';
import {
  CreatePayoutBatchDto,
  MarkPayoutPaidDto,
  ReverseCommissionDto,
} from './dto/commission.dto';

@ApiTags('Commissions & Payouts')
@ApiBearerAuth()
@Controller()
export class CommissionsController {
  constructor(private readonly commissionsService: CommissionsService) {}

  @Get('hr/me/commissions')
  @Roles(Role.HR_RECRUITER)
  @ApiOperation({ summary: 'Get logged-in HR commissions and masked bank details' })
  async getMyCommissions(@CurrentUser() user: AuthenticatedUser) {
    return this.commissionsService.getMyCommissions(user);
  }

  @Get('admin/commissions')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List commissions and payout batches (Admin)' })
  async listForAdmin() {
    return this.commissionsService.listAllForAdmin();
  }

  @Post('admin/commissions/:id/approve')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.FINANCE_APPROVE)
  @ApiOperation({ summary: 'Approve a verified HR commission (finance.approve)' })
  async approve(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commissionsService.approveCommission(id, user);
  }

  @Post('admin/payouts')
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.FINANCE_APPROVE)
  @Idempotent()
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Create a commission payout batch' })
  async createBatch(
    @Body() dto: CreatePayoutBatchDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commissionsService.createPayoutBatch(dto, user);
  }

  @Post('admin/payouts/:id/authorise')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.FINANCE_APPROVE)
  @ApiOperation({ summary: 'Authorise a payout batch (requires a different admin)' })
  async authorise(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commissionsService.authorisePayoutBatch(id, user);
  }

  @Post('admin/payouts/:id/mark-paid')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.FINANCE_APPROVE)
  @ApiOperation({ summary: 'Mark an authorised payout batch as paid' })
  async markPaid(
    @Param('id') id: string,
    @Body() dto: MarkPayoutPaidDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commissionsService.markPayoutBatchPaid(id, dto, user);
  }

  @Post('admin/commissions/:id/reverse')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.FINANCE_APPROVE)
  @ApiOperation({ summary: 'Reverse an HR commission' })
  async reverse(
    @Param('id') id: string,
    @Body() dto: ReverseCommissionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commissionsService.reverseCommission(id, dto, user);
  }
}
