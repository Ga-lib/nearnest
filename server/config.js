import crypto from 'node:crypto';

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const jwtSecret = env.JWT_SECRET || (production ? '' : crypto.randomBytes(32).toString('hex'));
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  if (production && !env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  return {
    production,
    port: Number(env.PORT) || 3000,
    mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nearnest',
    // Keeps this app in its own database, also on a cluster shared with other projects.
    dbName: env.MONGODB_DB || 'nearnest',
    jwtSecret,
    adminEmail: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
    adminPassword: env.ADMIN_PASSWORD || '',
    seedDemo: env.SEED_DEMO === 'true',
    // Render's edge (Cloudflare) overwrites this header with the visitor's address.
    clientIpHeader: env.CLIENT_IP_HEADER ?? (env.RENDER ? 'cf-connecting-ip' : ''),
    trustProxy: Number(env.TRUST_PROXY ?? (production ? 1 : 0)),
  };
}
