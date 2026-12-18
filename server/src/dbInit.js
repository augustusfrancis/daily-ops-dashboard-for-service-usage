import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import pool from './db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function initDatabase() {
  const schemaFile = resolve(__dirname, '../schema.sql');
  
  console.log('🔧 Initializing database schema...');
  console.log(`📁 Reading schema: ${schemaFile}`);
  
  const schema = readFileSync(schemaFile, 'utf-8');
  
  const client = await pool.connect();
  
  try {
    // Print target host (never the password)
    let targetInfo = 'localhost';
    if (process.env.DATABASE_URL) {
      // Extract host from connection string
      const match = process.env.DATABASE_URL.match(/@([^/]+)/);
      if (match) targetInfo = match[1];
    } else if (process.env.POSTGRES_HOST) {
      targetInfo = process.env.POSTGRES_HOST;
    }
    
    const result = await client.query('SELECT current_database()');
    const dbName = result.rows[0].current_database;
    console.log(`🎯 Target database: ${targetInfo} (${dbName})`);
    
    // Run the schema
    await client.query(schema);
    console.log('✅ Schema initialized successfully!');
    
  } catch (error) {
    console.error('❌ Schema initialization failed:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

initDatabase().catch(error => {
  console.error(error);
  process.exit(1);
});
