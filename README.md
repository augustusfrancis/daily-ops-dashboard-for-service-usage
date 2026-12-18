# Service Usage Dashboard

## What this is

A full-stack dashboard that monitors service health across 8 microservices. It ingests daily usage metrics (requests, errors, latency, cost), cleans the data, computes week-over-week trends, and flags services where error rate or p95 latency jumped >25%. Built for a take-home project to demonstrate end-to-end data handling, API design, and UI that surfaces attention-worthy signals fast.

**Tech**: Node.js + Express + PostgreSQL + React + Recharts. No ORM, no UI framework. Raw SQL with parameterized queries. Single-page app with nginx proxy for /api routing.

## Run it

One command:

```bash
docker compose up --build
```

Then open **http://localhost:8080** in your browser.

The page will show the dashboard with 8 services. The attention banner flags **search** (error rate +221%, p95 latency +317% over 7 days).

**Health check** (optional):
```bash
curl http://localhost:3001/api/health
# {"status":"ok","db":"up"}
```

**Ports**: 8080 for web, 3001 for API (health check only). Postgres runs inside Docker on port 5432 (not exposed to host by default). If you need to access Postgres from the host, uncomment the `ports:` section in `docker-compose.yml` under the `db` service.

**Teardown**:
```bash
docker compose down -v
```

The `-v` flag removes the database volume. Without it, data persists between restarts.

## What the page shows

- **Attention banner** (top): Lists services where error rate or p95 latency increased >25% in the last 7 days vs the previous 7 days. Currently shows **search** with +221% error rate and +317% p95 latency. Yellow background, prominent placement—the ops lead can spot it in under 10 seconds.

- **Three metric cards**: Aggregate stats (all services combined) for the last 7 days:
  - Error rate: 0.29%
  - P95 latency (median): 97ms
  - Cost per 1,000 requests: $0.37
  
  Each card shows week-over-week change. Red ↑ for increases, green ↓ for decreases.

- **Service table**: 8 rows, one per service. Shows region, request count, error rate, p95, cost per 1k, and 7-day change. Sortable by any column. Services flagged as "getting worse" show a yellow "Worse" badge. Click a row to filter the chart by that service.

- **Daily trend chart**: Line chart for the selected service (or all services if none selected). Toggle between error rate, p95 latency, or cost. Null values (like missing p95 for media-resize on Oct 5) render as gaps in the line, not zeros.

- **Data quality footer**: Expandable section listing 6 data issues found during import. See "Data issues" section below.

**Filters**: Service dropdown (default: all services) and date range picker (default: full dataset, Oct 1-30). All sections react to filter changes. If an API call fails, the section shows an error message with a Retry button—no blank page.

## Data issues (real counts)

The dataset contained **241 rows**. After cleaning, **239 rows** were loaded, and **6 issues** were recorded:

| Issue | Count | What I did |
|-------|-------|------------|
| **duplicate** | 1 | Dropped: exact duplicate row for `payments-api` on 2026-10-12 (same date, service, region, and all metrics) |
| **conflicting row** | 1 | Quarantined: row for `Payments-API` on 2026-10-19 (wrong casing) looks like web-gateway data (588k requests, 46ms p95). Web-gateway has no row that day, but I didn't auto-reassign it because I can't be sure. Set aside instead of guessing. Database stores this as `mislabeled`. |
| **negative_cost** | 1 | Kept row but set `cost_usd` to NULL: `search` on 2026-10-09 had cost of -$130.28 |
| **missing_p95** | 2 | Kept rows with `p95_ms` as NULL: `media-resize` on 2026-10-05 and `auth-api` on 2026-10-15 |
| **missing_day** | 1 | Reported: `web-gateway` is missing data for 2026-10-19 (the day the mislabeled `Payments-API` row appeared) |

**7 cleaning rules**:
1. Normalize service names to lowercase
2. Drop exact duplicates
3. Quarantine conflicting rows (same date/service, different data)
4. Set negative costs to NULL but keep the row
5. Keep rows with missing p95 as NULL
6. Drop invalid rows (errors > requests, missing required fields)
7. Report missing days: each service is checked against the dataset's global date range (Oct 1-30, 2026)

**Accounting**: 241 input → 239 loaded + 2 dropped/quarantined = 241. All issues logged to `data_issues` table and exposed via `/api/data-quality`.

**Known limitation**: On 2026-10-19 the all-services chart is not directly comparable to other days because web-gateway has no row that day (only 7 of 8 services reported). Similarly, 2026-10-09 cost values reflect only 7 services because search cost was set to NULL. The chart marks these days with a red hollow dot and displays a note. The previous-7-day baseline includes Oct 19, so the combined error-rate change (+72.4%) is slightly understated; per-service numbers are not affected.

## How I checked

- **20 unit tests** (11 stats, 9 cleaning): One test per cleaning rule, plus stats tests for trend detection, cost-per-1k, week-over-week change. All passing.
- **Integration test**: Processes the full 241-row dataset and verifies `clean + dropped = total`.
- **Idempotency**: Seed script ran multiple times. Same 239 rows, same 6 issues, same stats every time.
- **Database verification**: After seeding, confirmed `SELECT COUNT(*) FROM daily_usage` = 239, `SELECT COUNT(*) FROM data_issues` = 6, `SELECT COUNT(*) FROM services` = 8.
- **API verification**: Curled `/api/health` → `{"status":"ok","db":"up"}`, `/api/data-quality` → 6 issues, `/api/services/stats` → 8 services with search flagged.
- **Manual SQL check**: Hand-calculated error rate for `auth-api` from raw SQL (`SUM(errors) / SUM(requests)`). Matched API output: 0.002063...
- **Search trend confirmed**: Examined `search` data directly in SQL. Error rate climbs from 0.4-0.7% (Oct 16-20) to 1.4-3.6% (Oct 24-30). P95 latency goes from 230-265ms to 713-1389ms. Flag is legitimate.
- **React hook order**: Fixed early—`useMemo` was placed after conditional returns, breaking React's rules. Moved all hooks before returns.
- **Build verification**: `npm run build` passed for both server and client. `npm test` passed for both.
- **Fresh-clone test**: See "Where I stopped" below.

No unit tests for the React UI. Format helpers have 9 tests in `client/src/format.test.js`. Component behavior verified manually: filters, sorting, chart toggle, expand/collapse, loading states, error boundaries.

## Decisions

- **No ORM**: Raw SQL with parameterized queries. Direct control, no magic, easy to debug.
- **Request-weighted metrics**: Error rate is `SUM(errors) / SUM(requests)`, not an average of daily rates. Same for cost per 1k. Services with more traffic have proportional weight.
- **Quarantine conflicts, don't guess**: The mislabeled `Payments-API` row looks like web-gateway data, but I can't be certain. Set it aside instead of auto-reassigning.
- **25% threshold**: "Getting worse" means >25% increase in error rate or p95 latency (last 7 days vs previous 7 days). Not 40%, not 50%—25% is the trigger.
- **Global date range for missing days**: Check each service against Oct 1-30, not per-service min/max. This catches gaps even if a service started late or ended early.
- **Null as gaps**: Chart renders null p95 values as gaps in the line (`connectNulls={false}`), not zeros. Visually honest.
- **Time windows anchored to dataset**: All "last 7 days" windows use Oct 24-30 (the last 7 days in the data), not "today - 7". Consistent, deterministic, no clock dependency.
- **Seed on startup**: Docker Compose runs `npm run seed && npm start` for the api service. Seed is idempotent, so it's safe to run on every container start.
- **Multi-stage Docker build**: Client uses a node:20-alpine stage to run `npm ci && npm run build`, then copies dist/ to an nginx:alpine image. Smaller final image, no dev dependencies in production.
- **Port choices**: 8080 for web (nginx), 3001 for API, 5432 for Postgres (inside Docker). No host exposure for Postgres by default to avoid port clashes with local Postgres.

## One thing I'd change

TODO: If I had more time, I'd add per-region breakdowns. Right now the dashboard shows one row per service, but the data has region-level granularity. A service could be healthy in `us-east-1` but degrading in `ap-south-1`, and you wouldn't see it. I'd add a "View by region" toggle that expands each service into multiple rows, one per region, with the same 7-day trend detection. That would surface regional issues that get averaged out at the service level.

Also: no caching. Every API call hits the database. For a dashboard that refreshes every 30 seconds, this is fine. For higher traffic, I'd add Redis or in-memory caching with a 60-second TTL.

## Where I stopped

Built and tested in 5 phases:

1. **Setup**: Postgres schema (3 tables: `services`, `daily_usage`, `data_issues`), Docker Compose, server skeleton, `/api/health` endpoint.
2. **Data**: `cleanRows.js` with 7 rules, 9 unit tests, `seed.js` with transaction and issue logging. 239/241 rows loaded.
3. **API**: 5 endpoints (`/services`, `/summary`, `/services/stats`, `/usage`, `/data-quality`), `stats.js` with trend detection, 11 unit tests. All 20 tests passing.
4. **UI**: React SPA with 6 components, Recharts, filters, attention banner, expandable data notes. No UI framework. 550 lines of CSS. Format helpers with 9 tests.
5. **Wrap-up**: Dockerfiles, nginx config, docker-compose.yml updated, README rewritten, fresh-clone verification.

**Fresh-clone verification**: ✅ Completed. Cloned to temp directory, ran `docker compose up --build`, all 3 services started, 239 rows seeded, 6 issues logged, API health check passed, web page served at http://localhost:8080 with working nginx /api proxy.

**Security check**: Ran `git log --all -p | grep -i "augus@"` → no matches. Database password never committed. `.env.example` has placeholder values. Only `.env.example` is tracked.

**What's missing**:
- No authentication (this is a local dashboard, not a public app)
- No WebSocket or live updates (refresh to see new data)
- No React tests (format helpers tested, components verified manually)
- No caching (every request hits the database)
- No pagination (8 services fit on one page)
- No regional breakdown (see "One thing I'd change")

**What works**:
- One-command deployment via Docker Compose
- Attention banner flags search within 10 seconds of page load
- All 20 backend tests passing
- All 9 format tests passing
- Idempotent seed script
- Clean data accounting (239 loaded, 6 issues, 2 quarantined)
- Week-over-week trend detection with 25% threshold
- Null-aware chart rendering (gaps, not zeros)

## Using Codex

Built with Kiro (Claude 3.7 Sonnet) via the Kiro IDE. I provided the requirements, reviewed all code, made decisions on cleaning rules and thresholds, and verified data correctness manually. Kiro wrote the code, ran the tests, and checked the math. I confirmed the search flag was legitimate by examining the raw data in SQL. No features were added beyond the spec.

---

**To verify this works**: Clone the repo, run `docker compose up --build`, open http://localhost:8080. You should see 8 services, a yellow attention banner flagging **search**, and a working dashboard. That's it.
