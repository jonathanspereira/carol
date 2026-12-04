import { AuthUser } from '../interfaces/auth-user.interface';
export declare const CurrentUser: (...dataOrPipes: (keyof AuthUser | import("@nestjs/common").PipeTransform<any, any> | import("@nestjs/common").Type<import("@nestjs/common").PipeTransform<any, any>> | undefined)[]) => ParameterDecorator;
export declare const CurrentTenant: (...dataOrPipes: unknown[]) => ParameterDecorator;
