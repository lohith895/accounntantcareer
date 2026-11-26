import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request, Response } from 'express';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../constants/redis';
import { RATE_LIMIT_KEY, RateLimitOptions } from '../decorators/rate-limit.decorator';
import { AuthenticatedUser } from '../constants/roles';

interface RateLimitRequest extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!options) {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest<RateLimitRequest>();
    const res = http.getResponse<Response>();

    const bodyEmail =
      typeof req.body === 'object' && req.body !== null && 'email' in req.body
        ? String((req.body as { email?: unknown }).email ?? '').toLowerCase().trim()
        : '';
    const ip = req.ip || 'unknown';
    const identifier = req.user?.userId ?? (bodyEmail ? `${ip}:${bodyEmail}` : ip);
    const key = `rl:${options.keyPrefix}:${identifier}`;

    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, options.windowSeconds);
    }

    if (count > options.limit) {
      const ttl = await this.redis.ttl(key);
      const retryAfter = ttl > 0 ? ttl : options.windowSeconds;
      res.setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        {
          code: 'RATE_LIMITED',
          message: `Too many requests. Please try again in ${retryAfter} seconds.`,
          details: { retryAfterSeconds: retryAfter },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
