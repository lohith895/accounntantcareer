import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PAYMENTS_QUEUE } from '@common/constants/redis';
import { PaymentsService } from './payments.service';

@Processor(PAYMENTS_QUEUE)
export class PaymentsProcessor extends WorkerHost {
  private readonly logger = new Logger(PaymentsProcessor.name);

  constructor(private readonly paymentsService: PaymentsService) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    this.logger.log(`Processing ${job.name} (${job.id})`);
    if (job.name === 'entitlements.expire') {
      const expiredCount = await this.paymentsService.expireOverdueEntitlements();
      return { expiredCount };
    }
    return false;
  }
}
