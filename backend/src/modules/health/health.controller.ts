import { Controller, Get, Inject } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Connection } from 'mongoose';
import type Redis from 'ioredis';
import { Public } from '@common/decorators/public.decorator';
import { REDIS_CLIENT } from '@common/constants/redis';
import { StorageService } from '@common/storage/storage.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly storageService: StorageService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Check API, MongoDB, Redis, and S3 storage health' })
  async check(): Promise<{
    status: string;
    mongo: string;
    redis: string;
    storage: string;
    timestamp: string;
  }> {
    const mongoUp = this.connection.readyState === 1;

    let redisUp = false;
    try {
      const pong = await this.redis.ping();
      redisUp = pong === 'PONG';
    } catch {
      redisUp = false;
    }

    const storageUp = await this.storageService.ping();

    return {
      status: mongoUp && redisUp ? 'ok' : 'degraded',
      mongo: mongoUp ? 'up' : 'down',
      redis: redisUp ? 'up' : 'down',
      storage: storageUp ? 'up' : 'down',
      timestamp: new Date().toISOString(),
    };
  }
}
