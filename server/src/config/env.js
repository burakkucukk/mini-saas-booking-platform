require('dotenv').config();

// Default time zone for the whole app (slot calculation relies on it).
process.env.TZ = process.env.TZ || 'Europe/Istanbul';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'mini_saas_db',
  },
  // Managed Postgres (Render, Neon) needs TLS; a full connection string wins over the discrete DB_* values.
  databaseUrl: process.env.DATABASE_URL || '',
  // An explicit DATABASE_SSL=false wins (e.g. the local Docker Postgres has no TLS); otherwise production implies TLS.
  dbSsl: process.env.DATABASE_SSL ? process.env.DATABASE_SSL === 'true' : process.env.NODE_ENV === 'production',
  // Single-service production: Express also serves client/dist. Migrations (+ seed on an empty DB) run on boot.
  serveClient: process.env.SERVE_CLIENT === 'true',
  autoInitDb: process.env.AUTO_INIT_DB === 'true',
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 10,
};

if (!env.jwt.secret) {
  throw new Error('JWT_SECRET is not set. Copy .env.example to .env and set it.');
}

module.exports = env;
