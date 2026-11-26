import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ALLOCATION_QUEUE } from '@common/constants/redis';
import { AllocationService } from './allocation.service';

interface AllocationJobData {
  vacancyId?: string;
  assignmentId?: string;
  offerId?: string;
}

@Processor(ALLOCATION_QUEUE)
export class AllocationProcessor extends WorkerHost {
  private readonly logger = new Logger(AllocationProcessor.name);

  constructor(private readonly allocationService: AllocationService) {
    super();
  }

  async process(job: Job<AllocationJobData>): Promise<unknown> {
    this.logger.log(`Processing ${job.name} (${job.id})`);

    switch (job.name) {
      case 'vacancy.broadcast':
        if (job.data.vacancyId) {
          await this.allocationService.handleVacancyBroadcast(job.data.vacancyId);
        }
        return true;

      case 'vacancy.unclaimed-check':
        if (job.data.vacancyId) {
          return this.allocationService.handleUnclaimedCheck(job.data.vacancyId);
        }
        return false;

      case 'sla.contact-employer':
        if (job.data.assignmentId) {
          return this.allocationService.handleSlaCheckEvent(
            job.data.assignmentId,
            'CONTACT_EMPLOYER',
          );
        }
        return false;

      case 'sla.requirements':
        if (job.data.assignmentId) {
          return this.allocationService.handleSlaRequirements(job.data.assignmentId);
        }
        return false;

      case 'sla.screening-start':
        if (job.data.assignmentId) {
          return this.allocationService.handleSlaCheckEvent(
            job.data.assignmentId,
            'SCREENING_START',
          );
        }
        return false;

      case 'sla.update-cadence':
        if (job.data.assignmentId) {
          return this.allocationService.handleSlaCheckEvent(
            job.data.assignmentId,
            'UPDATE_CADENCE',
          );
        }
        return false;

      case 'offer.timeout':
        if (job.data.offerId) {
          return this.allocationService.handleOfferTimeout(job.data.offerId);
        }
        return false;

      case 'allocation.inactivity':
        return this.allocationService.handleDailyInactivityCheck();

      default:
        this.logger.warn(`Unknown allocation job name: ${job.name}`);
        return false;
    }
  }
}
