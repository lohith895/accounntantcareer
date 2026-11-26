import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Public } from '@common/decorators/public.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { RateLimit } from '@common/decorators/rate-limit.decorator';
import { Idempotent } from '@common/decorators/idempotent.decorator';
import { AUTH_COOKIE_NAME } from '@common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { UserWithRoleProfiles } from '@modules/users/users.service';
import { AuthResponseUser, AuthService, AuthTokenPair } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import {
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
  SendOtpDto,
  VerifyOtpDto,
} from './dto/otp.dto';

export const REFRESH_COOKIE_NAME = 'ac_refresh';
const ACCESS_COOKIE_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Idempotent()
  @Post('register')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Register a new user and role profile atomically' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: true; user: AuthResponseUser }> {
    const result = await this.authService.register(dto, {
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
      requestId: req.requestId,
    });
    this.setAuthCookies(res, result.tokens);
    return { success: true, user: result.user };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 5, windowSeconds: 60, keyPrefix: 'login' })
  @ApiOperation({ summary: 'Login with email and password (5/min rate limit)' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: true; user: AuthResponseUser }> {
    const result = await this.authService.login(dto, {
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
      requestId: req.requestId,
    });
    this.setAuthCookies(res, result.tokens);
    return { success: true, user: result.user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token with reuse detection' })
  async refresh(
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: true }> {
    const rawRefresh = (req.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];
    try {
      const tokens = await this.authService.refresh(rawRefresh, {
        ipAddress: req.ip,
        userAgent: req.header('user-agent'),
      });
      this.setAuthCookies(res, tokens);
      return { success: true };
    } catch (err) {
      this.clearAuthCookies(res);
      throw err;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout and revoke current session family' })
  async logout(
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: true; message: string }> {
    const rawRefresh = (req.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];
    await this.authService.logout(rawRefresh);
    this.clearAuthCookies(res);
    return { success: true, message: 'Logged out successfully' };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated user and role profile summary' })
  async me(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ user: UserWithRoleProfiles }> {
    return this.authService.getMe(user.userId);
  }

  @Public()
  @Post('otp/send')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 3, windowSeconds: 600, keyPrefix: 'otp-send' })
  @ApiOperation({ summary: 'Send 6-digit OTP (3 per 10 min rate limit)' })
  async sendOtp(
    @Body() dto: SendOtpDto,
  ): Promise<{ success: true; message: string; devOtp?: string }> {
    return this.authService.sendOtp(dto.identifier, dto.purpose);
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify 6-digit OTP' })
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ verified: boolean; user?: AuthResponseUser }> {
    const result = await this.authService.verifyOtp(
      dto.identifier,
      dto.purpose,
      dto.otp,
      {
        ipAddress: req.ip,
        userAgent: req.header('user-agent'),
      },
    );
    if (result.tokens) {
      this.setAuthCookies(res, result.tokens);
    }
    return { verified: result.verified, user: result.user };
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 3, windowSeconds: 600, keyPrefix: 'otp-send' })
  @ApiOperation({ summary: 'Request password reset OTP' })
  async requestPasswordReset(
    @Body() dto: PasswordResetRequestDto,
  ): Promise<{ success: true; message: string; devOtp?: string }> {
    return this.authService.sendOtp(dto.email, 'PASSWORD_RESET');
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm password reset using OTP' })
  async confirmPasswordReset(
    @Body() dto: PasswordResetConfirmDto,
  ): Promise<{ success: true; message: string }> {
    return this.authService.confirmPasswordReset(dto.email, dto.otp, dto.newPassword);
  }

  private setAuthCookies(res: Response, tokens: AuthTokenPair): void {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';

    res.cookie(AUTH_COOKIE_NAME, tokens.accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: ACCESS_COOKIE_MAX_AGE_MS,
      path: '/',
    });

    res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
      path: '/api/auth',
    });
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
  }
}
