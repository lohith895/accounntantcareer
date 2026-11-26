import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { createHash } from 'crypto';
import { Request, Response } from 'express';
import { Observable, from, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { IDEMPOTENT_KEY } from '../decorators/idempotent.decorator';
import { IdempotencyKey, IdempotencyKeyDocument } from '../schemas/idempotency-key.schema';
import { AuthenticatedUser } from '../constants/roles';

interface IdempotentRequest extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    @InjectModel(IdempotencyKey.name)
    private readonly idempotencyModel: Model<IdempotencyKeyDocument>,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const isIdempotent = this.reflector.getAllAndOverride<boolean>(IDEMPOTENT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!isIdempotent) {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<IdempotentRequest>();
    const res = http.getResponse<Response>();

    const rawKey = req.header('idempotency-key')?.trim();
    if (!rawKey) {
      throw new BadRequestException({
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'Idempotency-Key header is required for this operation',
      });
    }

    const scope = req.user?.userId ?? req.ip ?? 'anonymous';
    const method = req.method;
    const path = req.baseUrl + req.path;
    const requestHash = createHash('sha256')
      .update(JSON.stringify(req.body ?? {}))
      .digest('hex');

    return from(
      this.idempotencyModel.findOne({ key: rawKey, scope, method, path }).exec(),
    ).pipe(
      switchMap((existing) => {
        if (existing) {
          if (existing.requestHash !== requestHash) {
            throw new ConflictException({
              code: 'IDEMPOTENCY_KEY_CONFLICT',
              message: 'Idempotency-Key already used with a different request payload',
            });
          }
          if (existing.status === 'IN_PROGRESS') {
            throw new ConflictException({
              code: 'IDEMPOTENCY_IN_PROGRESS',
              message: 'A request with this Idempotency-Key is currently in progress',
            });
          }
          res.status(existing.responseStatus ?? 200);
          return of(existing.responseBody);
        }

        return from(
          this.idempotencyModel.create({
            key: rawKey,
            scope,
            method,
            path,
            requestHash,
            status: 'IN_PROGRESS',
          }),
        ).pipe(
          switchMap((record) =>
            next.handle().pipe(
              switchMap((body) =>
                from(
                  this.idempotencyModel.updateOne(
                    { _id: record._id },
                    {
                      $set: {
                        status: 'COMPLETED',
                        responseStatus: res.statusCode || 200,
                        responseBody: body,
                      },
                    },
                  ),
                ).pipe(switchMap(() => of(body))),
              ),
              catchError((err: unknown) =>
                from(this.idempotencyModel.deleteOne({ _id: record._id })).pipe(
                  switchMap(() => {
                    throw err;
                  }),
                ),
              ),
            ),
          ),
        );
      }),
    );
  }
}
