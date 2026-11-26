import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthenticatedUser, Role } from '../constants/roles';

interface JwtPayload {
  userId: string;
  email: string;
  role: Role;
  fullName: string;
  associatedId?: string;
  permissions?: string[];
}

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export const AUTH_COOKIE_NAME = 'ac_auth_token';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(request);

    if (isPublic) {
      if (token) {
        try {
          const secret = this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
          const payload = await this.jwtService.verifyAsync<JwtPayload>(token, { secret });
          request.user = {
            userId: payload.userId,
            email: payload.email,
            role: payload.role,
            fullName: payload.fullName,
            associatedId: payload.associatedId,
            permissions: payload.permissions ?? [],
          };
        } catch {
          // Ignore invalid optional token on public route
        }
      }
      return true;
    }

    if (!token) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication token is missing',
      });
    }

    try {
      const secret = this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, { secret });
      request.user = {
        userId: payload.userId,
        email: payload.email,
        role: payload.role,
        fullName: payload.fullName,
        associatedId: payload.associatedId,
        permissions: payload.permissions ?? [],
      };
      return true;
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_TOKEN',
        message: 'Authentication token is invalid or expired',
      });
    }
  }

  private extractToken(request: Request): string | null {
    const cookieToken = (request.cookies as Record<string, string | undefined> | undefined)?.[
      AUTH_COOKIE_NAME
    ];
    if (cookieToken) return cookieToken;

    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return null;
  }
}
