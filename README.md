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

# 4. Seed the database
npm run seed

# 5. Start the development server
npm run dev
```

The API will be available at `http://localhost:3001`.

**Run tests**:
```bash
cd server
npm test
```

Test the health endpoint:
```bash
curl http://localhost:3001/api/health
# Should return: {"status":"ok","db":"up"}
```

## 2. Data issues I found and what I did

The dataset contained 241 rows. After cleaning, 239 rows were loaded into the database, and 6 issues were recorded:

| Issue Type     | Count | Action Taken |
|----------------|-------|--------------|
| `duplicate`    | 1     | Dropped: exact duplicate row for `payments-api` on 2026-10-12 |
| `mislabeled`   | 1     | Quarantined: row for `Payments-API` on 2026-10-19 (wrong casing) with values matching `web-gateway`, conflicts with existing `payments-api` row |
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
7. Missing days within each service's date range reported

## 3. How I checked my work

- **Unit tests**: 8 focused tests covering each cleaning rule (duplicates, conflicts, normalization, negative cost, missing p95, invalid rows, missing days, immutability)
- **Integration test**: Processes the full dataset and verifies accounting (clean + dropped = total input)
- **Database verification**: Checked row counts and issue types after seeding
- **Idempotency**: Ran seed script twice to confirm identical results
- **Docker test**: Verified seed works with both local Postgres and Docker Compose

Run tests: `cd server && npm test`

## 4. One thing I'd change

TODO (Phase 5)
