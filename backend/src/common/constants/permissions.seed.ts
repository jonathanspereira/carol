import { PERMISSIONS } from './permissions';

export const PERMISSION_SEEDS = PERMISSIONS.map((key) => ({
  key,
  description: key.replace(/\./g, ' — ')
}));
