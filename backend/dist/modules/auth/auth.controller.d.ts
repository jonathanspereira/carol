import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthService } from './services/auth.service';
import { RegisterCompanyDto, LoginDto, ForgotPasswordDto, ResetPasswordDto } from './dto/auth.dto';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
export declare class AuthController {
    private readonly auth;
    private readonly config;
    constructor(auth: AuthService, config: ConfigService);
    registerCompany(dto: RegisterCompanyDto, res: Response): Promise<import("./services/auth.service").TokenPair>;
    login(dto: LoginDto, req: Request, res: Response): Promise<import("./services/auth.service").TokenPair>;
    refresh(bodyToken: string | undefined, req: Request, res: Response): Promise<import("./services/auth.service").TokenPair>;
    logout(bodyToken: string | undefined, req: Request, res: Response, user?: AuthUser): Promise<void>;
    forgot(dto: ForgotPasswordDto): Promise<{
        message: string;
        resetToken?: string;
    }>;
    reset(dto: ResetPasswordDto): Promise<void>;
    me(user: AuthUser): AuthUser;
    private setCookies;
}
