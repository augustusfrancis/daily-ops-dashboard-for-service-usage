import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool, types } = pg;

// Parse DATE columns as 'YYYY-MM-DD' strings instead of JS Date objects
// This prevents timezone shifts when pg converts DATE to Date
types.setTypeParser(1082, (val) => val); // 1082 is the OID for DATE type

// Determine if SSL is required
function needsSSL() {
  if (process.env.DB_SSL === 'true') return true;
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.includes('sslmode=require')) return true;
  return false;
}

// Configure from DATABASE_URL or individual PG* env vars
const poolConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      user: process.env.POSTGRES_USER || 'dashboard',
      password: process.env.POSTGRES_PASSWORD || 'dashboard',
      host: process.env.POSTGRES_HOST || 'localhost',
      port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
      database: process.env.POSTGRES_DB || 'dashboard',
    };

// Add SSL configuration if needed
if (needsSSL()) {
  poolConfig.ssl = { rejectUnauthorized: true };
}

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

export default pool;
