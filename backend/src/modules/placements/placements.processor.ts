import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PLACEMENTS_QUEUE } from '@common/constants/redis';
import { PlacementsService } from './placements.service';

@Processor(PLACEMENTS_QUEUE)
export class PlacementsProcessor extends WorkerHost {
  constructor(private readonly placementsService: PlacementsService) {
    super();
  }

  async process(job: Job<{ placementId: string }>): Promise<void> {
    if (job.name === 'placement.cooling-complete') {
      await this.placementsService.flagCoolingComplete(job.data.placementId);
    }
  }
}
