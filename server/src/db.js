import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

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
