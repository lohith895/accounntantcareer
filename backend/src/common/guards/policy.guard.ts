import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AuthenticatedUser } from '../constants/roles';

export type PolicyHandler = (
  user: AuthenticatedUser,
  request: Request,
) => Promise<boolean> | boolean;

export const CHECK_POLICY_KEY = 'checkPolicy';
export const CheckPolicy = (handler: PolicyHandler) =>
  SetMetadata(CHECK_POLICY_KEY, handler);

interface PolicyRequest extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class PolicyGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = this.reflector.getAllAndOverride<PolicyHandler | undefined>(
      CHECK_POLICY_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!handler) {
      return true;
    }

    const request = context.switchToHttp().getRequest<PolicyRequest>();
    const user = request.user;
    if (!user) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Resource not found' });
    }

    const allowed = await handler(user, request);
    if (!allowed) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Resource not found' });
    }

    return true;
  }
}
