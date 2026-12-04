import { SetMetadata } from '@nestjs/common'; export const ROLES_KEY = 'roles'; export const RequireRoles = (...r: string[]) => SetMetadata(ROLES_KEY, r);
