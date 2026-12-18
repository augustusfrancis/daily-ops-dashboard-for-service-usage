# Service Usage Dashboard

A dashboard for monitoring service health and usage across multiple services.

## 1. How to run

**Prerequisites**: Docker, Docker Compose, Node.js 18+

**Quick start** (for reviewers):

```bash
# Start database
docker compose up -d db

# Install dependencies, seed data, and run
cd server
npm install
npm run seed
npm run dev
```

The API will be available at `http://localhost:3001` and the database on `localhost:5433`.

> **Note**: Docker Compose uses port 5433 for Postgres to avoid conflicts with local instances. If you don't have a local Postgres running, you can change this to 5432 in `docker-compose.yml`.

**Run tests**:
```bash
cd server
npm test
```

**Health check**:
```bash
curl http://localhost:3001/api/health
# Should return: {"status":"ok","db":"up"}
```

**Alternative: Using local Postgres** (optional):

If you prefer to use a local Postgres instance:

```bash
# 1. Create database and schema
createdb dashboard
psql -d dashboard -f server/schema.sql

# 2. Configure connection
cp server/.env.example server/.env
# Edit server/.env: change port 5433 to 5432 (or your Postgres port)

# 3. Install, seed, and run
cd server
npm install
npm run seed
npm run dev
```

**Run tests**:
```bash
cd server
npm test

# Client format tests
cd client
node --test src/format.test.js
```

**Health check**:
```bash
curl http://localhost:3001/api/health
# Should return: {"status":"ok","db":"up"}
```

**Run the client in development**:
```bash
# In a separate terminal, with the server already running
cd client
npm install
npm run dev
# Open http://localhost:5173
```

## API

All endpoints accept optional query parameters: `service` (name), `from` and `to` (YYYY-MM-DD).

### GET /api/services
List all available services.

```bash
curl http://localhost:3001/api/services
# Returns: [{"name":"auth-api"},{"name":"ledger"}...]
```

### GET /api/summary
Aggregate metrics with 7-day windows (last 7 days vs previous 7 days).

```bash
curl http://localhost:3001/api/summary
curl "http://localhost:3001/api/summary?service=payments-api"
# Returns: { range, period, last_7d, prev_7d, change }
```

### GET /api/services/stats
Per-service stats with "getting worse" detection.

```bash
curl http://localhost:3001/api/services/stats
# Returns: [{ service, region, requests, error_rate, p95_ms, cost_per_1k, 
#             last_7d, prev_7d, change, getting_worse: { flag, reasons } }]
```

### GET /api/usage
Daily time series for charting.

```bash
curl "http://localhost:3001/api/usage?service=auth-api"
curl "http://localhost:3001/api/usage?from=2026-10-20&to=2026-10-25"
# Returns: [{ date, requests, errors, error_rate, p95_ms, cost_usd }...]
```

### GET /api/data-quality
Data quality issues found during import.

```bash
curl http://localhost:3001/api/data-quality
# Returns: { total, by_type, issues: [...] }
```

**Time windows**: All 7-day windows are anchored to the latest date in the dataset (2026-10-30), not today's date.

## Dashboard

The React page shows an at-a-glance view of service health:

- **Attention banner**: Lists services where error rate or p95 latency increased >25% (last 7 days vs previous 7 days). Currently flags `search` with +221% error rate and +317% p95 latency.
- **Three metric cards**: Error rate, p95 latency (median), and cost per 1,000 requests, each with last-7-day values and week-over-week change. Increases show red ↑, decreases show green ↓.
- **Service table**: Sortable table with per-service stats, 7-day change, and "Worse" badge for flagged services. Click a row to filter by that service.
- **Daily trend chart**: Toggleable line chart (error rate, p95, or cost) for the selected service. Null values (like missing p95 for media-resize on Oct 5) show as gaps, not zeros.
- **Data quality footer**: Expandable list of 6 data issues found during import (1 duplicate, 1 mislabeled, 1 negative cost, 2 missing p95, 1 missing day).

The page filters by service and date range. All sections have loading/error states with Retry buttons, so a failed API call doesn't blank the page.

## 2. Data issues I found and what I did

The dataset contained 241 rows. After cleaning, 239 rows were loaded into the database, and 6 issues were recorded:

| Issue Type     | Count | Action Taken |
|----------------|-------|--------------|
| `duplicate`    | 1     | Dropped: exact duplicate row for `payments-api` on 2026-10-12 |
| `mislabeled`   | 1     | Quarantined: row for `Payments-API` on 2026-10-19 (wrong casing) looks like web-gateway data (588k requests, 46ms p95, and web-gateway has no row that day), so I set it aside instead of reassigning it |
| `negative_cost`| 1     | Kept row but set `cost_usd` to NULL: `search` on 2026-10-09 had cost of -130.28 |
| `missing_p95`  | 2     | Kept rows with `p95_ms` as NULL: `media-resize` on 2026-10-05 and `auth-api` on 2026-10-15 |
| `missing_day`  | 1     | Reported: `web-gateway` is missing data for 2026-10-19 (a row exists for the mislabeled `Payments-API` on that date) |

**Cleaning rules applied:**
1. Service names normalized to lowercase
2. Exact duplicates dropped (same date, service, region, and all metrics)
3. Conflicting rows (same date/service, different data) quarantined
4. Negative costs set to NULL but row kept
5. Missing p95 latency kept as NULL
6. Invalid rows (errors > requests, missing required fields) dropped
7. Missing days reported: each service checked against the dataset's global date range (2026-10-01 to 2026-10-30)

## 3. How I checked my work

- **Unit tests**: 8 focused tests covering each cleaning rule (duplicates, conflicts, normalization, negative cost, missing p95, invalid rows, missing days, immutability)
- **Integration test**: Processes the full dataset and verifies accounting (clean + dropped = total input)
- **Database verification**: Checked row counts and issue types after seeding
- **Idempotency**: Ran seed script twice to confirm identical results
- **Docker test**: Verified seed works with both local Postgres and Docker Compose

Run tests: `cd server && npm test`

## 4. One thing I'd change

TODO (Phase 5)
