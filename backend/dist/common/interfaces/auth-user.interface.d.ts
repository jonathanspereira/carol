export interface AuthUser {
    userId: string;
    companyId: string;
    email: string;
    name: string;
    roles: string[];
    permissions: string[];
}
export interface JwtPayload {
    sub: string;
    companyId: string;
    email: string;
    name: string;
    roles: string[];
    permissions: string[];
    type: 'access';
}
