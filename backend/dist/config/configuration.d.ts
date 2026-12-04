export interface AppConfig {
    env: string;
    port: number;
    apiPrefix: string;
    databaseUrl: string;
    directUrl: string;
    jwt: {
        accessSecret: string;
        refreshSecret: string;
        accessExpiresIn: string;
        refreshExpiresIn: string;
    };
    cookie: {
        domain: string;
        secure: boolean;
        sameSite: 'lax' | 'strict' | 'none';
    };
    corsOrigins: string[];
    throttle: {
        ttlMs: number;
        limit: number;
    };
    passwordPepper: string;
}
declare const _default: () => AppConfig;
export default _default;
