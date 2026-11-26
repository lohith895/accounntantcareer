import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Response } from 'express';
import { RequestWithId } from '../middleware/request-id.middleware';
import { AuthenticatedUser } from '../constants/roles';

interface LogRequest extends RequestWithId {
  user?: AuthenticatedUser;
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<LogRequest>();
    const res = http.getResponse<Response>();
    const start = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Date.now() - start;
          this.logger.log(
            JSON.stringify({
              requestId: req.requestId ?? 'unknown',
              method: req.method,
              path: req.originalUrl,
              statusCode: res.statusCode,
              durationMs,
              userId: req.user?.userId ?? null,
            }),
          );
        },
        error: () => {
          const durationMs = Date.now() - start;
          this.logger.warn(
            JSON.stringify({
              requestId: req.requestId ?? 'unknown',
              method: req.method,
              path: req.originalUrl,
              statusCode: res.statusCode,
              durationMs,
              userId: req.user?.userId ?? null,
            }),
          );
        },
      }),
    );
  }
}
