// Atlas shows connection strings with a <db_password> placeholder. With DB_PASSWORD set,
// the password is filled in here, so the string never has to be edited by hand.
function withPassword(uri, password) {
  if (!uri.includes('<db_password>')) return uri;
  if (!password) throw new Error('DB_PASSWORD is required because MONGODB_URI contains <db_password>');
  return uri.replace('<db_password>', () => encodeURIComponent(password));
}

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  // When unset, the server creates one and keeps it in the database (lib/secret.js).
  const jwtSecret = env.JWT_SECRET || '';
  if (jwtSecret && jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  if (production && !env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  return {
    production,
    port: Number(env.PORT) || 3000,
    mongoUri: withPassword(env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nearnest', env.DB_PASSWORD),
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
