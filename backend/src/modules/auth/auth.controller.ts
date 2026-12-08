import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UnauthorizedException } from '@nestjs/common'; import { ApiTags } from '@nestjs/swagger'; import { ConfigService } from '@nestjs/config'; import type { Request, Response } from 'express';
import { randomBytes } from 'crypto';

function randomCsrf(): string { return randomBytes(32).toString('hex'); }
import { AuthService } from './services/auth.service'; import { RegisterCompanyDto, LoginDto, ForgotPasswordDto, ResetPasswordDto } from './dto/auth.dto'; import { Public } from '../../common/decorators/public.decorator'; import { CurrentUser } from '../../common/decorators/current-user.decorator'; import { AuthUser } from '../../common/interfaces/auth-user.interface';
const REFRESH_COOKIE = 'carol_refresh'; const ACCESS_COOKIE = 'carol_access'; const CSRF_COOKIE = 'carol_csrf';
function publicTokens(t: { accessToken: string; user: unknown }): { accessToken: string; user: unknown } { return { accessToken: t.accessToken, user: t.user }; }
 const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
@ApiTags('auth') @Controller('auth') export class AuthController { constructor(private readonly auth: AuthService, private readonly config: ConfigService) {}
  @Public() @Post('register-company') async registerCompany(@Body() dto: RegisterCompanyDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) { const t = await this.auth.registerCompany(dto); this.setCookies(res, t.accessToken, t.refreshToken, (req as Request & { cookies?: Record<string,string> }).cookies?.[CSRF_COOKIE]); return publicTokens(t); }
  @Public()
  @Get('csrf')
  csrf(@Res({ passthrough: true }) res: Response) {
    const token = randomCsrf();
    const secure = this.config.get<boolean>('cookie.secure') ?? false;
    const sameSite = this.config.get<'lax' | 'strict' | 'none'>('cookie.sameSite') ?? 'lax';
    const domain = this.config.get<string>('cookie.domain');
    res.cookie(CSRF_COOKIE, token, { httpOnly: false, secure, sameSite, path: '/', ...(domain && domain !== 'localhost' ? { domain } : {}) });
    return { csrfToken: token }; // value handed to frontend for X-CSRF-Token; not a session secret
  }

  @Public() @HttpCode(HttpStatus.OK) @Post('login') async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) { const t = await this.auth.login(dto, req.ip, req.headers['user-agent']); this.setCookies(res, t.accessToken, t.refreshToken, (req as Request & { cookies?: Record<string,string> }).cookies?.[CSRF_COOKIE]); return publicTokens(t); }
  @Public() @HttpCode(HttpStatus.OK) @Post('refresh') async refresh(@Body('refreshToken') bodyToken: string | undefined, @Req() req: Request, @Res({ passthrough: true }) res: Response) { const c = (req as Request & { cookies?: Record<string, string> }).cookies; const token = bodyToken ?? c?.[REFRESH_COOKIE]; if (!token) throw new UnauthorizedException('Refresh token ausente'); const t = await this.auth.refresh(token, req.ip, req.headers['user-agent']); this.setCookies(res, t.accessToken, t.refreshToken, (req as Request & { cookies?: Record<string,string> }).cookies?.[CSRF_COOKIE]); return publicTokens(t); }
  @HttpCode(HttpStatus.NO_CONTENT) @Post('logout') async logout(@Body('refreshToken') bodyToken: string | undefined, @Req() req: Request, @Res({ passthrough: true }) res: Response, @CurrentUser() user?: AuthUser) { const c = (req as Request & { cookies?: Record<string, string> }).cookies; await this.auth.logout(bodyToken ?? c?.[REFRESH_COOKIE] ?? '', user?.userId); res.clearCookie(ACCESS_COOKIE, { path: '/' }); res.clearCookie(REFRESH_COOKIE, { path: '/' }); res.clearCookie(CSRF_COOKIE, { path: '/' }); }
  @Public() @HttpCode(HttpStatus.OK) @Post('forgot-password') forgot(@Body() dto: ForgotPasswordDto) { return this.auth.forgotPassword(dto.email); }
  @Public() @HttpCode(HttpStatus.NO_CONTENT) @Post('reset-password') reset(@Body() dto: ResetPasswordDto) { return this.auth.resetPassword(dto.token, dto.password, dto.passwordConfirmation); }
  @Get('me') me(@CurrentUser() user: AuthUser) { return user; }
  private setCookies(res: Response, accessToken: string, refreshToken: string, existingCsrf?: string): void { const secure = this.config.get<boolean>('cookie.secure') ?? false; const sameSite = this.config.get<'lax' | 'strict' | 'none'>('cookie.sameSite') ?? 'lax'; const domain = this.config.get<string>('cookie.domain'); const base = { httpOnly: true, secure, sameSite, path: '/', ...(domain && domain !== 'localhost' ? { domain } : {}) }; res.cookie(ACCESS_COOKIE, accessToken, { ...base, maxAge: 15 * 60 * 1000 }); res.cookie(REFRESH_COOKIE, refreshToken, { ...base, maxAge: REFRESH_TTL_MS });
    // CSRF double-submit cookie (readable by frontend; sent back as X-CSRF-Token header).
    // Reuse an existing token when present so cookie+header stay in sync; only generate when missing. No unexpected rotation.
    res.cookie(CSRF_COOKIE, existingCsrf && existingCsrf.length ? existingCsrf : randomCsrf(), { ...base, httpOnly: false, maxAge: REFRESH_TTL_MS }); } }
