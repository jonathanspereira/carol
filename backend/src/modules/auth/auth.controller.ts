import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthService } from './services/auth.service';
import { RegisterCompanyDto } from './dto/register-company.dto';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

const REFRESH_COOKIE = 'carol_refresh';
const ACCESS_COOKIE = 'carol_access';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService) {}

  @Public()
  @Post('register-company')
  async registerCompany(@Body() dto: RegisterCompanyDto, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.auth.registerCompany(dto);
    this.setCookies(res, tokens.accessToken, tokens.refreshToken);
    return tokens;
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.auth.login(dto, req.ip, req.headers['user-agent']);
    this.setCookies(res, tokens.accessToken, tokens.refreshToken);
    return tokens;
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(@Body('refreshToken') bodyToken: string | undefined, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
    const token = bodyToken ?? cookies?.[REFRESH_COOKIE];
    if (!token) throw new UnauthorizedException('Refresh token ausente');
    const tokens = await this.auth.refresh(token, req.ip, req.headers['user-agent']);
    this.setCookies(res, tokens.accessToken, tokens.refreshToken);
    return tokens;
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(@Body('refreshToken') bodyToken: string | undefined, @Req() req: Request, @Res({ passthrough: true }) res: Response, @CurrentUser() user?: AuthUser) {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
    await this.auth.logout(bodyToken ?? cookies?.[REFRESH_COOKIE] ?? '', user?.userId);
    this.clearCookies(res);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('reset-password')
  reset(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.password, dto.passwordConfirmation);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  private setCookies(res: Response, accessToken: string, refreshToken: string): void {
    const secure = this.config.get<boolean>('cookie.secure') ?? false;
    const sameSite = this.config.get<'lax' | 'strict' | 'none'>('cookie.sameSite') ?? 'lax';
    const domain = this.config.get<string>('cookie.domain');
    const base = { httpOnly: true, secure, sameSite, path: '/', ...(domain && domain !== 'localhost' ? { domain } : {}) };
    res.cookie(ACCESS_COOKIE, accessToken, { ...base, maxAge: 15 * 60 * 1000 });
    res.cookie(REFRESH_COOKIE, refreshToken, { ...base, maxAge: REFRESH_TTL_MS });
  }
  private clearCookies(res: Response): void {
    res.clearCookie(ACCESS_COOKIE, { path: '/' });
    res.clearCookie(REFRESH_COOKIE, { path: '/' });
  }
}

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
