import { SetMetadata } from '@nestjs/common'; export const PERMISSIONS_KEY = 'permissions'; export const RequirePermissions = (...p: string[]) => SetMetadata(PERMISSIONS_KEY, p);
