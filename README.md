# Service Usage Dashboard

A dashboard for monitoring service health and usage across multiple services.

## 1. How to run

**Prerequisites**: Node.js 18+, PostgreSQL (local instance)

**Setup**:

```bash
# 1. Create the database and tables
createdb dashboard  # or use psql to create manually
psql -d dashboard -f server/schema.sql

# 2. Configure database connection
# Copy server/.env.example to server/.env and update with your Postgres credentials

# 3. Install server dependencies
cd server
npm install

# 4. Start the development server
npm run dev
```

The API will be available at `http://localhost:3001`.

Test the health endpoint:
```bash
curl http://localhost:3001/api/health
# Should return: {"status":"ok","db":"up"}
```

## 2. Data issues I found and what I did

TODO (Phase 2)

## 3. How I checked my work

TODO (Phase 2+)

## 4. One thing I'd change

TODO (Phase 5)
