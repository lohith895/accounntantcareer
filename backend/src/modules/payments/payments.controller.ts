import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '@common/decorators/public.decorator';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Idempotent } from '@common/decorators/idempotent.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { PaymentsService } from './payments.service';
import { RefundPaymentDto, VerifyPaymentDto } from './dto/payment.dto';

@ApiTags('Payments & Entitlements')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('payments/orders')
  @ApiBearerAuth()
  @Roles(Role.APPLICANT)
  @Idempotent()
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Create a Razorpay order for ₹299 entitlement' })
  async createOrder(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.paymentsService.createOrder(user);
  }

  @Post('payments/verify')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Verify Razorpay payment signature & capture status' })
  async verify(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: VerifyPaymentDto,
  ): Promise<Record<string, unknown>> {
    return this.paymentsService.verifyPayment(user, dto);
  }

  @Public()
  @Post('webhooks/razorpay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle Razorpay payment webhook idempotently' })
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Headers('x-razorpay-event-id') eventId: string | undefined,
    @Body() body: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    return this.paymentsService.handleRazorpayWebhook(
      req.rawBody,
      signature,
      eventId,
      body,
    );
  }

  @Post('admin/payments/:id/refund')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.FINANCE_REFUND)
  @ApiOperation({ summary: 'Refund payment and revoke entitlement (Admin finance.refund)' })
  async refund(
    @Param('id') id: string,
    @Body() dto: RefundPaymentDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.paymentsService.refundPayment(
      id,
      user,
      dto.reason,
      req.ip,
      req.requestId,
    );
  }

  @Get('admin/reconciliation')
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @RequirePermissions(AdminPermission.FINANCE_APPROVE)
  @ApiOperation({ summary: 'Get payment & entitlement reconciliation report (Admin)' })
  async reconciliation(): Promise<Record<string, unknown>> {
    return this.paymentsService.getReconciliation();
  }
}
