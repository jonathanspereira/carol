import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { RegisterCompanyDto, LoginDto } from '../dto/auth.dto';
export interface TokenPair {
    accessToken: string;
    refreshToken: string;
    user: AuthUser;
}
export declare class AuthService {
    private readonly prisma;
    private readonly jwt;
    private readonly config;
    private readonly audit;
    constructor(prisma: PrismaService, jwt: JwtService, config: ConfigService, audit: AuditService);
    private pepper;
    onModuleInit(): Promise<void>;
    ensurePermissions(): Promise<void>;
    hashPassword(p: string): Promise<string>;
    verifyPassword(hash: string, p: string): Promise<boolean>;
    private sha256;
    registerCompany(dto: RegisterCompanyDto): Promise<TokenPair>;
    login(dto: LoginDto, ip?: string, userAgent?: string): Promise<TokenPair>;
    issueTokens(userId: string, ip?: string, userAgent?: string): Promise<TokenPair>;
    refresh(refreshToken: string, ip?: string, userAgent?: string): Promise<TokenPair>;
    logout(refreshToken: string, userId?: string): Promise<void>;
    forgotPassword(email: string): Promise<{
        message: string;
        resetToken?: string;
    }>;
    resetPassword(token: string, password: string, passwordConfirmation: string): Promise<void>;
    loadAuthUser(userId: string): Promise<AuthUser>;
}
