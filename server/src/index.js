import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pool from './db.js';
import {
  getServices,
  getSummary,
  getServicesStats,
  getUsage,
  getDataQuality,
} from './routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Health check route
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'up' });
  } catch (error) {
    console.error('Database health check failed:', error);
    res.status(503).json({ status: 'error', db: 'down' });
  }
});

// API routes
app.get('/api/services', getServices);
app.get('/api/summary', getSummary);
app.get('/api/services/stats', getServicesStats);
app.get('/api/usage', getUsage);
app.get('/api/data-quality', getDataQuality);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
