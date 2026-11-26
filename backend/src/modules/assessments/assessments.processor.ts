import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ASSESSMENTS_QUEUE } from '@common/constants/redis';
import { AssessmentsService } from './assessments.service';

@Processor(ASSESSMENTS_QUEUE)
export class AssessmentsProcessor extends WorkerHost {
  private readonly logger = new Logger(AssessmentsProcessor.name);

  constructor(private readonly assessmentsService: AssessmentsService) {
    super();
  }

  async process(job: Job<{ attemptId?: string }>): Promise<unknown> {
    this.logger.log(`Processing ${job.name} (${job.id})`);
    if (job.name === 'attempt.auto-submit' && job.data.attemptId) {
      return this.assessmentsService.submitAttempt(job.data.attemptId, undefined, true);
    }
    return false;
  }
}
