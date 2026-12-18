import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool, types } = pg;

// Parse DATE columns as 'YYYY-MM-DD' strings instead of JS Date objects
// This prevents timezone shifts when pg converts DATE to Date
types.setTypeParser(1082, (val) => val); // 1082 is the OID for DATE type

// Configure from DATABASE_URL or individual PG* env vars
const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        user: process.env.POSTGRES_USER || 'dashboard',
        password: process.env.POSTGRES_PASSWORD || 'dashboard',
        host: process.env.POSTGRES_HOST || 'localhost',
        port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
        database: process.env.POSTGRES_DB || 'dashboard',
      }
);

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

export default pool;
