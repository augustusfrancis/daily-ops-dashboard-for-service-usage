# Service Health Dashboard

A daily dashboard for an operations team. It shows error rate, latency and cost for 8 services over 30 days, and points out any service that is getting worse. Built with React, Node.js/Express and PostgreSQL.

**🌐 Live Demo**: https://dashboard-for-service-usage-iota.vercel.app

**📖 New to the dashboard?** Read the [User Manual](USER_MANUAL.md) for a complete guide on how to use the dashboard and understand the data.

## Quick Start

## Local Development

### Run with Docker

```bash
docker compose up --build
```

Then open **http://localhost:8080**. The API is at http://localhost:3001 (try `/api/health`).

This builds the database, loads and cleans the data, and starts the API and the page. No other steps are needed. To stop and wipe the data:

```bash
docker compose down -v
```

### Without Docker

Needs Node 20+ and a running Postgres 16+.

```bash
cd server
cp .env.example .env      # then edit the Postgres settings
npm install
npm run seed             # cleans and loads data/service-usage.json
npm run dev              # API on :3001
```

In a second terminal:

```bash
cd client
npm install
npm run dev              # page on http://localhost:5173
```

### Run the tests

```bash
cd server && npm test
cd client && npm test
```

## What the page shows

## Documentation

- **[User Manual](USER_MANUAL.md)** - Complete guide for end users, including:
  - How to access and use the dashboard
  - Understanding all metrics and indicators
  - Why it shows errors after long periods of inactivity
  - Troubleshooting common issues
  - Mobile and desktop usage

## Deployment Architecture

The application is deployed across three cloud platforms:

- **Frontend**: Vercel (https://dashboard-for-service-usage-iota.vercel.app)
  - Serves the React application
  - Auto-deploys from `main` branch
  - Proxies `/api/*` requests to Render backend

- **Backend**: Render (https://daily-ops-dashboard-for-service-usage.onrender.com)
  - Node.js Express API
  - Free tier: Goes to sleep after 15 minutes of inactivity
  - First request after sleep takes 30-60 seconds to wake up

- **Database**: Neon PostgreSQL
  - Serverless PostgreSQL 18
  - Stores 8 services, 239 usage records, 6 data quality issues
  - SSL-secured connection

**Note**: The 30-60 second delay on first visit after inactivity is normal for Render's free tier. See the [User Manual](USER_MANUAL.md#-why-does-it-show-an-error-when-you-visit-after-a-long-time) for details.

## Local Development

### Run with Docker

Built for someone with ten minutes each morning who needs to know: is anything getting worse, and what changed since last week?

- **Attention banner**: services that are getting worse, with the reason.
- **Three numbers**, each compared with the previous week:
  - **Error rate** = total errors ÷ total requests. Not an average of daily percentages, so busy days count for more.
  - **p95 latency** = the median of the daily p95 values.
  - **Cost per 1,000 requests** = total cost ÷ total requests × 1000, using only days where cost is valid.
- **Service table** with the same numbers per service. Click a row to filter, click a column to sort, and use the search box.
- **Daily trend chart** for error rate, p95 latency or cost.
- **Data notes** at the bottom, listing every problem found in the source file.
- **Filters**: service and date range.

**"Getting worse" rule:** a service is flagged if, over the last 7 days compared with the 7 days before, its error rate rose more than 25% (ignored when the earlier error rate is below 0.1%, to avoid noise on tiny numbers) or its p95 latency rose more than 25%.

The 7-day windows end on the latest date in the data (2026-10-30), not on today's date.

## Data issues I found and what I did

The source file has 241 rows (8 services × 30 days should be 240). The seed script cleans it and records every issue in a `data_issues` table, which the page shows at the bottom.

| Issue | Where | What I did |
|---|---|---|
| Exact duplicate row | payments-api, Oct 12 | Dropped the copy |
| Conflicting row | "Payments-API" (capitalised), Oct 19 | Did not load it. It looks like web-gateway data (large volume, low latency, and web-gateway has no row that day), but I can't be sure, so I set it aside instead of reassigning it |
| Negative cost (-130.28) | search, Oct 9 | Kept the row, set cost to NULL |
| Missing p95 latency | media-resize Oct 5, auth-api Oct 15 | Kept the row, p95 is NULL (shown as a gap, never as 0) |
| Missing day | web-gateway, Oct 19 | Reported only, nothing invented |
| Service names in mixed case | "Payments-API" | Names are trimmed and lowercased |

Result: 241 rows read, 239 loaded, 2 not loaded (1 duplicate, 1 conflicting), 6 issues logged. Missing days are checked against the full date range of the dataset (Oct 1–30).

I did not look for every possible problem, only the ones that would distort the numbers.

## How I checked my work

- **Unit tests** (23 server, 9 client). They cover the cleaning rules (duplicate, conflicting row, name casing, negative cost, missing p95, invalid row, missing day, input not modified), the metric calculations (including a case where averaging daily rates would give a different answer than weighting by requests), the "getting worse" rule (threshold, tiny baseline, null values) and the number formatters.
- **Hand-check against SQL.** The auth-api error rate over the whole period:
  ```sql
  SELECT SUM(errors)::numeric / SUM(requests) AS error_rate
  FROM daily_usage du JOIN services s ON du.service_id = s.id
  WHERE s.name = 'auth-api';
  -- 0.002063  ->  the page shows 0.21%
  ```

## Decisions and trade-offs

- **Plain SQL, no ORM.** The queries are simple aggregations and are easier to read as SQL.
- **Request-weighted rates.** High-traffic days should count for more than quiet ones.
- **Set aside instead of guess.** For the conflicting Oct 19 row I chose a visible gap over a confident but possibly wrong correction.
- **Missing values stay missing.** NULL p95 or cost shows as "—" in the cards and as a gap in the chart, never as 0.
- **Windows anchored to the data.** The data is from October 2026, so "last 7 days" means the last 7 days in the data.
- **No login.** It is a read-only internal page, so I left authentication out.

## Where I stopped / not done

- No login or user roles.
- No alerts, email or export.
- The 25% rule is a fixed threshold I picked. It is not tuned against real incident history.
- Services that are consistently bad but not getting worse (for example `reports`, with a p95 near 960 ms) show as OK.
- The API has no automated tests against a real database. The cleaning and metric logic is tested, and I checked the endpoints by hand.

## Using Codex

I had Codex build it in five phases (setup, data cleaning with tests, API, React page, Docker and README), asking for a plan before each one and pushing back on additions. I rejected its first README draft, which had a wrong date range and a SQL check that didn't match the dashboard. I recomputed the numbers from the raw JSON myself, then had it correct them.
