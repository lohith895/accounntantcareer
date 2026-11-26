import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { INTERVIEWS_QUEUE } from '@common/constants/redis';
import { StorageService } from '@common/storage/storage.service';
import { InterviewsService } from './interviews.service';

const execFileAsync = promisify(execFile);

@Processor(INTERVIEWS_QUEUE)
export class InterviewsProcessor extends WorkerHost {
  private readonly logger = new Logger(InterviewsProcessor.name);

  constructor(
    private readonly interviewsService: InterviewsService,
    private readonly storageService: StorageService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async process(
    job: Job<{ egressId?: string; objectKey?: string; sourceFile?: string }>,
  ): Promise<unknown> {
    this.logger.log(`Processing ${job.name} (${job.id})`);
    if (job.name === 'interviews.retention-cleanup') {
      const deletedCount = await this.interviewsService.cleanupExpiredRecordings();
      return { deletedCount };
    }
    if (job.name === 'recording.fetch' && job.data.objectKey && job.data.sourceFile) {
      return this.fetchRecording(job.data.objectKey, job.data.sourceFile);
    }
    return false;
  }

  private async fetchRecording(
    objectKey: string,
    sourceFile: string,
  ): Promise<{ objectKey: string; size: number }> {
    const destPath = this.storageService.resolveSafePath(objectKey);
    await fs.promises.mkdir(path.dirname(destPath), { recursive: true });

    const sourceHost = this.configService.get<string>('RECORDING_SOURCE_HOST', '');
    const sourceDir = this.configService.get<string>(
      'RECORDING_SOURCE_DIR',
      './recordings-tmp',
    );
    const remoteOrLocalPath = path.posix.join(sourceDir, path.basename(sourceFile));

    if (!sourceHost) {
      const stat = await fs.promises.stat(remoteOrLocalPath);
      await fs.promises.copyFile(remoteOrLocalPath, destPath);
      const destStat = await fs.promises.stat(destPath);
      if (destStat.size !== stat.size) {
        throw new Error(`Recording size mismatch for ${objectKey}`);
      }
      await fs.promises.rm(remoteOrLocalPath, { force: true });
      return { objectKey, size: destStat.size };
    }

    await execFileAsync('rsync', [
      '-az',
      '--remove-source-files',
      `${sourceHost}:${remoteOrLocalPath}`,
      destPath,
    ]);
    const destStat = await fs.promises.stat(destPath);
    if (destStat.size <= 0) {
      throw new Error(`Fetched recording is empty for ${objectKey}`);
    }
    return { objectKey, size: destStat.size };
  }
}
