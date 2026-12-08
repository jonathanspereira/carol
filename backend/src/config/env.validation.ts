const PROD = () => (process.env.NODE_ENV ?? 'development') === 'production';

/** Required env. Fail fast at startup. Never log values. */
export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const missing: string[] = [];
  const req = (key: string) => { const v = config[key]; if (v === undefined || v === null || v === '') missing.push(key); };
  req('DATABASE_URL');
  req('DIRECT_URL');
  req('JWT_ACCESS_SECRET');
  req('JWT_REFRESH_SECRET');
  // allow DIRECT_URL fallback to DATABASE_URL in non-production
  if (!PROD() && missing.includes('DIRECT_URL') && config.DATABASE_URL) missing.splice(missing.indexOf('DIRECT_URL'), 1);
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}`);

  if (PROD()) {
    const weak = ['change-me', 'change_me', 'replace-with', 'dev-', 'test', 'secret', 'password'];
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
      const v = String(config[key] ?? '');
      if (v.length < 32) throw new Error(`${key} must be at least 32 chars in production`);
      if (weak.some((w) => v.toLowerCase().includes(w))) throw new Error(`${key} appears to contain a placeholder value`);
    }
    const cors = String(config.CORS_ORIGINS ?? '');
    if (!cors || cors.includes('localhost') || cors.includes('*')) throw new Error('CORS_ORIGINS must list explicit production origins');
    if ((config.COOKIE_SECURE ?? '').toString() === 'false') throw new Error('COOKIE_SECURE must be true in production');
  }
  return config;
}
