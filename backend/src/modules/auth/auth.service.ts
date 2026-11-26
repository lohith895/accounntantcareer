import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Connection, Model, Types } from 'mongoose';
import * as argon2 from 'argon2';
import { createHash, randomInt } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { AUTH_NOTIFICATIONS_QUEUE } from '@common/constants/redis';
import { Role } from '@common/constants/roles';
import { runInTransaction } from '@common/utils/transaction.helper';
import { AuditService } from '@modules/audit/audit.service';
import { UsersService, UserWithRoleProfiles } from '@modules/users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import {
  OtpPurpose,
  OtpVerification,
  OtpVerificationDocument,
} from './schemas/otp-verification.schema';
import { UserSession, UserSessionDocument } from './schemas/user-session.schema';

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponseUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
  associatedId?: string;
}

interface RefreshJwtPayload {
  userId: string;
  familyId: string;
  tokenId: string;
}

const ACCESS_EXPIRES_IN = '15m';
const REFRESH_EXPIRES_IN = '30d';
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(UserSession.name)
    private readonly sessionModel: Model<UserSessionDocument>,
    @InjectModel(OtpVerification.name)
    private readonly otpModel: Model<OtpVerificationDocument>,
    @InjectQueue(AUTH_NOTIFICATIONS_QUEUE)
    private readonly notificationsQueue: Queue,
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(
    dto: RegisterDto,
    meta: { ipAddress?: string; userAgent?: string; requestId?: string },
  ): Promise<{ user: AuthResponseUser; tokens: AuthTokenPair }> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException({
        code: 'EMAIL_EXISTS',
        message: 'An account with this email already exists',
      });
    }

    const passwordHash = await argon2.hash(dto.password);

    const { user, associatedId } = await runInTransaction(
      this.connection,
      async (session) => {
        const created = await this.usersService.createUserWithProfile(
          {
            email: dto.email,
            passwordHash,
            role: dto.role as unknown as Role,
            fullName: dto.fullName,
            phone: dto.phone,
          },
          session,
        );

        await this.auditService.log(
          {
            userId: String(created.user._id),
            role: created.user.role,
            action: 'USER_REGISTERED',
            entityType: 'USER',
            entityId: String(created.user._id),
            ipAddress: meta.ipAddress,
            requestId: meta.requestId,
            newValue: { email: created.user.email, role: created.user.role },
          },
          session,
        );

        return created;
      },
    );

    const tokens = await this.createSessionAndTokens(
      {
        userId: String(user._id),
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        associatedId,
        permissions: user.permissions ?? [],
      },
      meta,
    );

    return {
      user: {
        id: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        associatedId,
      },
      tokens,
    };
  }

  async login(
    dto: LoginDto,
    meta: { ipAddress?: string; userAgent?: string; requestId?: string },
  ): Promise<{ user: AuthResponseUser; tokens: AuthTokenPair }> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message:
          'Your account has been suspended by administration. Please contact support.',
      });
    }

    const profileView = await this.usersService.getUserWithProfiles(String(user._id));
    const tokens = await this.createSessionAndTokens(
      {
        userId: String(user._id),
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        associatedId: profileView?.associatedId,
        permissions: user.permissions ?? [],
      },
      meta,
    );

    return {
      user: {
        id: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        associatedId: profileView?.associatedId,
      },
      tokens,
    };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthTokenPair> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_MISSING',
        message: 'Refresh token is missing',
      });
    }

    let payload: RefreshJwtPayload;
    try {
      const secret = this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
      payload = await this.jwtService.verifyAsync<RefreshJwtPayload>(rawRefreshToken, {
        secret,
      });
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token is invalid or expired',
      });
    }

    const session = await this.sessionModel
      .findOne({ tokenId: payload.tokenId, familyId: payload.familyId })
      .exec();

    if (!session) {
      await this.revokeFamily(payload.familyId, 'UNKNOWN_SESSION_TOKEN');
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REUSED',
        message: 'Session is invalid. Please log in again.',
      });
    }

    if (session.isRevoked) {
      await this.revokeFamily(session.familyId, 'REFRESH_TOKEN_REUSE_DETECTED');
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REUSED',
        message: 'Refresh token reuse detected. Session family revoked.',
      });
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await this.revokeFamily(session.familyId, 'SESSION_EXPIRED');
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_EXPIRED',
        message: 'Refresh token expired. Please log in again.',
      });
    }

    const incomingHash = this.sha256(rawRefreshToken);
    if (incomingHash !== session.refreshTokenHash) {
      await this.revokeFamily(session.familyId, 'TOKEN_HASH_MISMATCH');
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REUSED',
        message: 'Refresh token mismatch. Session family revoked.',
      });
    }

    const profileView = await this.usersService.getUserWithProfiles(
      String(session.userId),
    );
    if (!profileView || profileView.status === 'SUSPENDED') {
      await this.revokeFamily(session.familyId, 'USER_UNAVAILABLE');
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'User account is unavailable',
      });
    }

    const newTokenId = uuidv4();
    const accessToken = await this.signAccessToken({
      userId: profileView.id,
      email: profileView.email,
      role: profileView.role,
      fullName: profileView.fullName,
      associatedId: profileView.associatedId,
      permissions: profileView.permissions,
    });
    const newRefreshToken = await this.signRefreshToken({
      userId: profileView.id,
      familyId: session.familyId,
      tokenId: newTokenId,
    });

    await runInTransaction(this.connection, async (dbSession) => {
      await this.sessionModel.updateOne(
        { _id: session._id },
        {
          $set: {
            isRevoked: true,
            revokedReason: 'ROTATED',
            replacedByTokenId: newTokenId,
          },
        },
        { session: dbSession },
      );

      await this.sessionModel.create(
        [
          {
            userId: session.userId,
            familyId: session.familyId,
            tokenId: newTokenId,
            refreshTokenHash: this.sha256(newRefreshToken),
            userAgent: meta.userAgent ?? null,
            ipAddress: meta.ipAddress ?? null,
            expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
          },
        ],
        { session: dbSession },
      );
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    try {
      const secret = this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
      const payload = await this.jwtService.verifyAsync<RefreshJwtPayload>(
        rawRefreshToken,
        { secret },
      );
      await this.revokeFamily(payload.familyId, 'USER_LOGOUT');
    } catch {
      // Best-effort revocation on logout
    }
  }

  async getMe(userId: string): Promise<{ user: UserWithRoleProfiles }> {
    const profile = await this.usersService.getUserWithProfiles(userId);
    if (!profile) {
      throw new UnauthorizedException({
        code: 'USER_NOT_FOUND',
        message: 'User session no longer valid',
      });
    }
    return { user: profile };
  }

  async sendOtp(
    identifier: string,
    purpose: OtpPurpose,
  ): Promise<{ success: true; message: string; devOtp?: string }> {
    const normalized = identifier.toLowerCase().trim();
    const code = String(randomInt(100000, 999999));

    await this.otpModel.create({
      identifier: normalized,
      purpose,
      otpHash: this.sha256(code),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    await this.notificationsQueue.add('send-otp', {
      identifier: normalized,
      purpose,
      requestedAt: new Date().toISOString(),
    });

    const isNonProd = this.configService.get<string>('NODE_ENV') !== 'production';
    return {
      success: true,
      message: 'OTP dispatched successfully',
      ...(isNonProd ? { devOtp: code } : {}),
    };
  }

  async verifyOtp(
    identifier: string,
    purpose: OtpPurpose,
    otp: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ): Promise<{
    verified: boolean;
    user?: AuthResponseUser;
    tokens?: AuthTokenPair;
  }> {
    const normalized = identifier.toLowerCase().trim();
    const record = await this.otpModel
      .findOne({ identifier: normalized, purpose, usedAt: null })
      .sort({ createdAt: -1 })
      .exec();

    if (!record || record.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException({
        code: 'OTP_EXPIRED',
        message: 'OTP is invalid or has expired',
      });
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      throw new BadRequestException({
        code: 'OTP_MAX_ATTEMPTS',
        message: 'Maximum OTP verification attempts exceeded',
      });
    }

    if (this.sha256(otp) !== record.otpHash) {
      await this.otpModel.updateOne({ _id: record._id }, { $inc: { attempts: 1 } }).exec();
      throw new BadRequestException({
        code: 'OTP_INVALID',
        message: 'Incorrect OTP code',
      });
    }

    await this.otpModel
      .updateOne({ _id: record._id }, { $set: { usedAt: new Date() } })
      .exec();

    if (purpose === 'LOGIN') {
      const user = await this.usersService.findByEmail(normalized);
      if (!user) {
        throw new UnauthorizedException({
          code: 'USER_NOT_FOUND',
          message: 'No account found for this identifier',
        });
      }
      const profileView = await this.usersService.getUserWithProfiles(String(user._id));
      const tokens = await this.createSessionAndTokens(
        {
          userId: String(user._id),
          email: user.email,
          role: user.role,
          fullName: user.fullName,
          associatedId: profileView?.associatedId,
          permissions: user.permissions ?? [],
        },
        meta ?? {},
      );
      return {
        verified: true,
        user: {
          id: String(user._id),
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          status: user.status,
          associatedId: profileView?.associatedId,
        },
        tokens,
      };
    }

    return { verified: true };
  }

  async confirmPasswordReset(
    email: string,
    otp: string,
    newPassword: string,
  ): Promise<{ success: true; message: string }> {
    await this.verifyOtp(email, 'PASSWORD_RESET', otp);
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new BadRequestException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    const passwordHash = await argon2.hash(newPassword);
    await this.usersService.updatePasswordHash(String(user._id), passwordHash);
    await this.sessionModel
      .updateMany(
        { userId: new Types.ObjectId(String(user._id)), isRevoked: false },
        { $set: { isRevoked: true, revokedReason: 'PASSWORD_RESET' } },
      )
      .exec();

    return { success: true, message: 'Password updated successfully' };
  }

  private async createSessionAndTokens(
    userPayload: {
      userId: string;
      email: string;
      role: Role;
      fullName: string;
      associatedId?: string;
      permissions: string[];
    },
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthTokenPair> {
    const familyId = uuidv4();
    const tokenId = uuidv4();
    const accessToken = await this.signAccessToken(userPayload);
    const refreshToken = await this.signRefreshToken({
      userId: userPayload.userId,
      familyId,
      tokenId,
    });

    await this.sessionModel.create({
      userId: new Types.ObjectId(userPayload.userId),
      familyId,
      tokenId,
      refreshTokenHash: this.sha256(refreshToken),
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ipAddress ?? null,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    return { accessToken, refreshToken };
  }

  private async signAccessToken(payload: {
    userId: string;
    email: string;
    role: Role;
    fullName: string;
    associatedId?: string;
    permissions: string[];
  }): Promise<string> {
    const secret = this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
    return this.jwtService.signAsync(payload, {
      secret,
      expiresIn: ACCESS_EXPIRES_IN,
    });
  }

  private async signRefreshToken(payload: RefreshJwtPayload): Promise<string> {
    const secret = this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    return this.jwtService.signAsync(payload, {
      secret,
      expiresIn: REFRESH_EXPIRES_IN,
    });
  }

  private async revokeFamily(familyId: string, reason: string): Promise<void> {
    await this.sessionModel
      .updateMany(
        { familyId, isRevoked: false },
        { $set: { isRevoked: true, revokedReason: reason } },
      )
      .exec();
  }

  private sha256(input: string): string {
    return createHash('sha256').update(input).digest('hex');
  }
}
