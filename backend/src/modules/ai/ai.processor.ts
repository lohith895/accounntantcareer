import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { AI_QUEUE } from '@common/constants/redis';
import { AiService } from './ai.service';

// Retry backoff schedule: 1m, 5m, 30m, 2h, 4h
const AI_BACKOFF_DELAYS_MS = [
  60_000,
  300_000,
  1_800_000,
  7_200_000,
  14_400_000,
];

@Processor(AI_QUEUE, {
  settings: {
    backoffStrategy: (attemptsMade: number): number =>
      AI_BACKOFF_DELAYS_MS[
        Math.min(Math.max(0, attemptsMade - 1), AI_BACKOFF_DELAYS_MS.length - 1)
      ],
  },
})
export class AiProcessor extends WorkerHost {
  private readonly logger = new Logger(AiProcessor.name);

  constructor(private readonly aiService: AiService) {
    super();
  }

  async process(job: Job<{ attemptId?: string }>): Promise<unknown> {
    this.logger.log(`Processing ${job.name} (${job.id})`);
    if (job.name === 'ai.evaluate-attempt' && job.data.attemptId) {
      try {
        return await this.aiService.runEvaluationJob(job.data.attemptId);
      } catch (err: unknown) {
        const maxAttempts = job.opts?.attempts ?? 1;
        if (job.attemptsMade + 1 >= maxAttempts) {
          const msg = err instanceof Error ? err.message : String(err);
          await this.aiService.markEvaluationFailed(job.data.attemptId, msg);
        }
        throw err;
      }
    }
    return false;
  }
}
