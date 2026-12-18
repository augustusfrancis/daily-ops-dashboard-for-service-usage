import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import pool from './db.js';
import { cleanRows } from './cleanRows.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function seed() {
  const dataFile = process.env.DATA_FILE || resolve(__dirname, '../../data/service-usage.json');
  
  console.log('🌱 Seeding database...');
  
  // Print target host (never the password)
  let targetInfo = 'localhost';
  if (process.env.DATABASE_URL) {
    // Extract host from connection string
    const match = process.env.DATABASE_URL.match(/@([^/]+)/);
    if (match) targetInfo = match[1];
  } else if (process.env.POSTGRES_HOST) {
    targetInfo = process.env.POSTGRES_HOST;
  }
  
  const client = await pool.connect();
  try {
    const result = await client.query('SELECT current_database()');
    const dbName = result.rows[0].current_database;
    console.log(`🎯 Seeding database on host: ${targetInfo} (${dbName})`);
  } finally {
    client.release();
  }
  
  console.log(`📁 Reading: ${dataFile}`);
  
  // Read and clean data
  const rawData = JSON.parse(readFileSync(dataFile, 'utf-8'));
  console.log(`📊 Rows read: ${rawData.length}`);
  
  const { clean, issues } = cleanRows(rawData);
  console.log(`✓ Clean rows: ${clean.length}`);
  console.log(`⚠ Issues found: ${issues.length}`);
  
  const client2 = await pool.connect();
  
  try {
    await client2.query('BEGIN');
    
    // Clear existing data
    await client2.query('TRUNCATE data_issues, daily_usage, services RESTART IDENTITY CASCADE');
    
    // Insert distinct services
    const serviceNames = [...new Set(clean.map(r => r.service))];
    const serviceMap = new Map(); // service name -> id
    
    for (const name of serviceNames) {
      const result = await client2.query(
        'INSERT INTO services (name) VALUES ($1) RETURNING id',
        [name]
      );
      serviceMap.set(name, result.rows[0].id);
    }
    console.log(`✓ Inserted ${serviceNames.length} services`);
    
    // Insert clean daily_usage rows
    for (const row of clean) {
      await client2.query(
        `INSERT INTO daily_usage 
         (usage_date, service_id, region, requests, errors, p95_ms, cost_usd)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          row.date,
          serviceMap.get(row.service),
          row.region,
          row.requests,
          row.errors,
          row.p95_ms,
          row.cost_usd,
        ]
      );
    }
    console.log(`✓ Inserted ${clean.length} daily_usage rows`);
    
    // Insert data issues
    for (const issue of issues) {
      await client2.query(
        `INSERT INTO data_issues 
         (issue_type, usage_date, service_raw, action_taken, raw_row)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          issue.issue_type,
          issue.usage_date,
          issue.service_raw,
          issue.action_taken,
          JSON.stringify(issue.raw_row),
        ]
      );
    }
    console.log(`✓ Inserted ${issues.length} data_issues rows`);
    
    await client2.query('COMMIT');
    
    // Print summary
    console.log('\n📈 Summary:');
    console.log(`  Rows read:          ${rawData.length}`);
    console.log(`  Rows loaded:        ${clean.length}`);
    
    const droppedOrQuarantined = issues.filter(i => 
      i.action_taken === 'dropped' || i.action_taken.includes('quarantined')
    ).length;
    console.log(`  Rows dropped/quarantined: ${droppedOrQuarantined}`);
    
    // Count by issue type
    const issueTypes = {};
    for (const issue of issues) {
      issueTypes[issue.issue_type] = (issueTypes[issue.issue_type] || 0) + 1;
    }
    
    console.log('\n📋 Issues by type:');
    for (const [type, count] of Object.entries(issueTypes).sort()) {
      console.log(`  ${type.padEnd(20)}: ${count}`);
    }
    
    console.log('\n✅ Seed complete!');
    
  } catch (error) {
    await client2.query('ROLLBACK');
    console.error('❌ Seed failed:', error);
    throw error;
  } finally {
    client2.release();
    await pool.end();
  }
}

seed().catch(error => {
  console.error(error);
  process.exit(1);
});
