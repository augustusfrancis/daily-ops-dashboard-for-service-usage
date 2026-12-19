# Service Health Dashboard - User Manual

**Live Dashboard**: https://dashboard-for-service-usage-iota.vercel.app

## 📖 Table of Contents

1. [What is this Dashboard?](#what-is-this-dashboard)
2. [Getting Started](#getting-started)
3. [Understanding the Dashboard](#understanding-the-dashboard)
4. [Common Issues & Solutions](#common-issues--solutions)
5. [Technical Architecture](#technical-architecture)
6. [Local Development](#local-development)

---

## What is this Dashboard?

The **Service Health Dashboard** is a monitoring tool that helps you track the performance and reliability of multiple services over time. It displays:

- **Error rates** - How often requests fail
- **Response times** (p95 latency) - How fast services respond
- **Costs** - How much each service costs to run
- **Trends** - How metrics change over time
- **Data quality issues** - Problems found in the source data

---

## Getting Started

### 🌐 Accessing the Dashboard

1. Open your web browser (Chrome, Firefox, Safari, Edge)
2. Visit: https://dashboard-for-service-usage-iota.vercel.app
3. Wait 30-60 seconds if you see a loading or error message on first visit

### ⏰ Why Does It Show an Error When You Visit After a Long Time?

**This is completely normal!** Here's why:

**Problem**: When you open the dashboard after not visiting for a while (15+ minutes), you may see:
- "Error loading data" message
- Empty metrics showing "—"
- Loading spinners that don't complete

**Reason**: The backend API (hosted on Render's free tier) **goes to sleep** after 15 minutes of inactivity. When you visit the site:
1. First request wakes up the sleeping server
2. Render needs 30-60 seconds to start the server
3. Once awake, all subsequent requests are instant

**Solution**: 
- ✅ **Wait 30-60 seconds and refresh the page**
- ✅ The data will load automatically
- ✅ After the first load, everything works instantly

**Why it worked "after some time" yesterday**: The server woke up automatically while waiting, and when you checked again, it was already running and serving data!

**Important**: This only happens on the **first visit** after the server has been idle for 15+ minutes. Once awake, all subsequent requests are instant until it goes idle again.

---

## Understanding the Dashboard

### 🎯 Dashboard Sections

#### 1. **Header**
```
Service Health Dashboard
Oct 1 - Oct 30, 2026
```
- Shows the date range of data being displayed
- Displays project title

---

#### 2. **Filters**

**Service Dropdown**
- **"All services"**: View combined metrics for all services
- **Specific service**: View data for one service only (e.g., "auth-api", "search")

**From / To Date Pickers**
- Select custom date ranges to analyze
- Default shows all available data (Oct 1-30, 2026)

**Reset Button**
- Returns filters to default state (all services, full date range)

**How to use**:
1. Click "Service" dropdown → Select a service
2. OR set date range using From/To fields
3. Dashboard updates automatically
4. Click "Reset" to clear filters

---

#### 3. **⚠️ Attention Banner**

This yellow banner appears when a service needs attention:

```
⚠️ Needs attention: search (error rate up 221% vs previous 7 days)
```

**What it means**:
- A service is performing worse than the previous 7-day period
- **Error rate increase**: More requests are failing
- **p95 latency increase**: Responses are slower

**What to do**:
- Click the blue service name to filter and investigate
- Check the trend chart to see when issues started
- Review the service table for current metrics

**When it's empty**:
- ✅ All services are performing normally
- No significant degradation detected

---

#### 4. **📊 Metric Cards**

Four key metrics are displayed:

**A. Error Rate**
```
Error Rate
0.38%
↑ 15.2% vs prev 7d
```
- **What it shows**: Percentage of requests that failed
- **Good**: < 1% (less than 1 in 100 requests fail)
- **Warning**: > 1%
- **Critical**: > 5%
- **Arrow indicators**:
  - 🔼 Red = Increased (worse)
  - 🔽 Green = Decreased (better)
  - — Gray = No change or insufficient data

**B. p95 Latency**
```
p95 Latency
165 ms
↓ 3.2% vs prev 7d
```
- **What it shows**: 95% of requests complete within this time
- **Good**: < 200ms (fast response)
- **Warning**: 200-500ms
- **Critical**: > 500ms
- **Example**: 165ms means 95% of requests finish in under 165 milliseconds

**C. Total Requests**
```
Total Requests
42,345,678
↑ 12.3% vs prev 7d
```
- **What it shows**: Total number of API requests in the selected period
- **Higher is typically good**: Shows service usage
- **Sudden drops**: May indicate outages

**D. Total Cost**
```
Total Cost
$16,245.33
↑ 8.1% vs prev 7d
```
- **What it shows**: Total infrastructure cost (USD) for the period
- **Monitor**: Unexpected increases may indicate inefficiency
- **Cost per 1k**: Check the services table for cost efficiency

---

#### 5. **📋 Services Table**

A detailed breakdown of each service:

| Column | Meaning | Good Values | Warning |
|--------|---------|-------------|---------|
| **Service** | Service name (e.g., auth-api) | — | — |
| **Error Rate** | % of failed requests | < 1% | > 1% |
| **p95 (ms)** | Response time for 95% of requests | < 200ms | > 500ms |
| **Cost per 1k** | Cost per 1,000 requests | Lower is better | Sudden increases |
| **Error rate vs prev 7 days** | Change compared to last week | ↓ Green | ↑ Red |
| **Status** | Health indicator | ✅ OK | ⚠️ Worse |

**Features**:
- **Search**: Filter services by name
- **Sort**: Click column headers to sort (↑/↓)
- **Click rows**: Click any row to filter the entire dashboard to that service
- **Status badges**:
  - 🟢 **OK**: Service is performing normally
  - 🟡 **Worse**: Significant degradation detected (hover to see reasons)

**How to read "Cost per 1k"**:
```
$0.42
```
This means every 1,000 requests costs $0.42. Lower is more cost-efficient.

---

#### 6. **📈 Daily Trend Chart**

**Chart Title**:
```
Error rate, all services
```
Shows which metric and which service(s) you're viewing.

**Metric Toggle Buttons**:
- **Error Rate**: Shows failure percentage over time
- **p95 Latency**: Shows response time trends
- **Cost**: Shows daily infrastructure costs

**How to read the chart**:
- **X-axis**: Dates (e.g., Oct 1, Oct 15, Oct 30)
- **Y-axis**: Metric values (%, ms, or USD)
- **Blue line**: Daily metric values
- **🔴 Hollow red dots**: Incomplete data days (not all services reported)

**Incomplete Data Notes**:
```
● Oct 19: only 7 of 8 services reported, so the combined value is not comparable.
```
- Some services didn't report data on these days
- Values may be artificially lower
- Use caution when comparing these days

**How to use**:
1. Select a service from the table or filter
2. Toggle between Error Rate / p95 / Cost
3. Look for spikes or unusual patterns
4. Hover over points to see exact values

---

#### 7. **📝 Data Quality Notes**

Click "👁 Show data quality notes" to expand.

**Issue Summary**:
```
duplicate: 1    mislabeled: 1    missing_day: 1    missing_p95: 2    negative_cost: 1
```
Shows counts of data quality issues found in the source data.

**Issues Table**:

| Issue Type | Date | Service | Action Taken |
|------------|------|---------|--------------|
| **duplicate** | Exact same record appeared twice | Dropped (removed) |
| **mislabeled** | Wrong service name case | Quarantined (not loaded) |
| **missing_day** | Date gap in service data | Reported only |
| **missing_p95** | No latency data | Row kept, p95 shown as "—" |
| **negative_cost** | Invalid cost value | Row kept, cost shown as "—" |

**What this means**:
- The dashboard automatically detects and handles bad data
- **Dropped**: Removed to prevent duplicates
- **Quarantined**: Flagged for manual review
- **Reported only**: Noted but no action needed
- **Row kept, field NULL**: Data partially usable

**Why it matters**:
- Ensures metrics are accurate
- Explains why some values show "—"
- Helps identify data source problems

---

## Common Issues & Solutions

### ❌ Issue 1: "Error loading data" When Visiting After a Long Time

**Symptoms**:
- Dashboard shows error messages
- Metrics display "—"
- Empty charts

**Cause**: Backend server (Render free tier) is sleeping after 15+ minutes of inactivity

**Solution**:
1. ✅ **Wait 30-60 seconds**
2. ✅ **Refresh the page** (F5 or Ctrl+R)
3. ✅ Data will load normally

**Why this happens**: 
- Render's free tier puts inactive apps to sleep after 15 minutes of no visitors
- First request wakes the server (takes 30-60 seconds to start)
- All subsequent requests work instantly
- Server stays awake as long as people keep visiting
- This is **normal behavior** for free hosting

---

### ❌ Issue 2: Chart Shows "—" for Some Values

**Cause**: Missing data in source (see Data Quality Notes)

**Solution**: This is expected. The data quality section explains which services/dates have missing information.

---

### ❌ Issue 3: Mobile Layout Looks Wrong

**Solution**: 
- Clear browser cache (Ctrl+Shift+Delete)
- Hard refresh (Ctrl+F5)
- Dashboard is fully responsive on all screen sizes (375px - 1920px+)

---

### ❌ Issue 4: Different Data Than Yesterday

**Cause**: Dashboard was redeployed or database was reseeded

**Solution**: This is intentional if updates were made. Data persists in Neon PostgreSQL unless manually changed.

---

## Technical Architecture

### 🏗️ System Components

```
┌─────────────────────────────────────────────────┐
│          USER'S WEB BROWSER                     │
│   https://dashboard-for-service-usage-iota...   │
└─────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────┐
│          VERCEL (Frontend Hosting)              │
│   • Serves React application                    │
│   • Proxies /api/* requests to Render           │
│   • Auto-deploys from GitHub main branch        │
└─────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────┐
│          RENDER (Backend API Hosting)           │
│   • Node.js + Express server                    │
│   • Endpoints: /api/health, /api/usage, etc.    │
│   • Free tier: Sleeps after 15min inactivity    │
└─────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────┐
│          NEON (PostgreSQL Database)             │
│   • Stores service usage data                   │
│   • 8 services, 239 daily records, 6 issues     │
│   • Serverless Postgres with SSL                │
└─────────────────────────────────────────────────┘
```

### 📦 Technology Stack

**Frontend (Client)**:
- React 18 (UI framework)
- Vite (Build tool)
- Recharts (Data visualization)
- Hosted on **Vercel**

**Backend (Server)**:
- Node.js 20
- Express (API framework)
- pg (PostgreSQL client)
- Hosted on **Render**

**Database**:
- PostgreSQL 18 (Neon serverless)
- SSL-secured connection

---

## Local Development

### 🚀 Running Locally (Option 1: Docker)

**Prerequisites**: Docker Desktop installed

```bash
# 1. Clone the repository
git clone <repository-url>

# 2. Start all services
docker compose up

# 3. Access the dashboard
http://localhost:8080
```

**What this does**:
- Starts local PostgreSQL database
- Seeds sample data automatically
- Runs API server on port 3001
- Serves client on port 8080

**To stop**:
```bash
docker compose down
```

**To stop and delete data**:
```bash
docker compose down -v
```

---

### 🛠️ Running Locally (Option 2: Manual Setup)

**Prerequisites**: Node.js 18+, PostgreSQL 14+

#### Setup Database

```bash
# Option A: Use Neon (cloud database)
cd server
$env:DATABASE_URL = "postgresql://neondb_owner:npg_...@ep-proud-resonance...neon.tech/neondb?sslmode=require"
npm run db:init
npm run seed

# Option B: Use local PostgreSQL
# Edit server/.env with your local credentials
npm run db:init
npm run seed
```

#### Run Backend

```bash
cd server
npm install
npm run dev
# Server runs on http://localhost:3001
```

#### Run Frontend

```bash
cd client
npm install
npm run dev
# Client runs on http://localhost:5173
```

---

### 🧪 Testing

```bash
# Test backend
cd server
npm test

# Test frontend
cd client
npm test

# Build for production
cd client
npm run build
```

---

## 📊 Data Model

### Services Table
- **id**: Auto-incrementing primary key
- **name**: Service name (unique)

### Daily Usage Table
- **id**: Auto-incrementing primary key
- **usage_date**: Date of the record
- **service_id**: Foreign key to services
- **region**: Geographic region (e.g., us-east-1)
- **requests**: Total number of requests
- **errors**: Total number of failed requests
- **p95_ms**: 95th percentile latency in milliseconds
- **cost_usd**: Daily cost in USD

### Data Issues Table
- **id**: Auto-incrementing primary key
- **issue_type**: Type of issue (duplicate, missing_p95, etc.)
- **usage_date**: Date of the problematic record
- **service_raw**: Original service name
- **action_taken**: What the system did (dropped, quarantined, etc.)
- **raw_row**: Full original data in JSON format

---

## 🎯 Best Practices

### For Users
1. ✅ Bookmark the dashboard URL
2. ✅ Check the dashboard regularly (daily/weekly)
3. ✅ Investigate yellow "Needs attention" banners immediately
4. ✅ Compare trends week-over-week, not day-to-day
5. ✅ Review Data Quality Notes monthly

### For Administrators
1. ✅ Monitor Render logs for backend errors
2. ✅ Check Neon database usage and limits
3. ✅ Upgrade from Render free tier to prevent sleep delays
4. ✅ Set up alerts for critical error rate thresholds
5. ✅ Review and clean up data quality issues regularly

---

## 📞 Support & Troubleshooting

### Quick Checklist

- [ ] Waited 60 seconds and refreshed page?
- [ ] Tried opening in incognito/private mode?
- [ ] Checked browser console for errors (F12)?
- [ ] Verified internet connection?
- [ ] Tried different browser?

### Advanced Troubleshooting

**Check Backend Status**:
```
Visit: https://daily-ops-dashboard-for-service-usage.onrender.com/api/health
Expected: {"status":"ok","db":"up"}
```

**Check Vercel Deployment**:
- Visit: https://vercel.com/dashboard
- Check deployment logs for errors

**Check Render Status**:
- Visit: https://dashboard.render.com
- View server logs for errors

---

## 🔐 Security Notes

- ✅ Database credentials are stored as environment variables (not in code)
- ✅ All connections use SSL/TLS encryption
- ✅ No sensitive data is exposed in the UI
- ✅ API has CORS configured for Vercel domain only

---

## 📅 Maintenance

### Weekly Tasks
- [ ] Review "Needs attention" services
- [ ] Check data quality issues
- [ ] Verify all services are reporting

### Monthly Tasks
- [ ] Review cost trends
- [ ] Archive old data (if needed)
- [ ] Update documentation

---

## 🎓 Glossary

| Term | Definition |
|------|------------|
| **Error Rate** | Percentage of requests that resulted in errors (failed) |
| **p95 Latency** | 95% of requests complete within this time (milliseconds) |
| **Cost per 1k** | Cost to process 1,000 requests (USD) |
| **Render** | Cloud platform hosting the backend API |
| **Vercel** | Cloud platform hosting the frontend application |
| **Neon** | Serverless PostgreSQL database provider |
| **Docker** | Containerization tool for local development |
| **API** | Application Programming Interface (backend server) |
| **SSL** | Secure Sockets Layer (encryption for data in transit) |

---

## 📄 License

This project is part of the ID8NXT service monitoring solution.

---

**Last Updated**: December 2024  
**Dashboard Version**: 1.0.0  
**Live URL**: https://dashboard-for-service-usage-iota.vercel.app

---

## 🆘 Still Having Issues?

The most common issue is the **30-60 second wake-up delay** when the Render server is sleeping. This is completely normal for free tier hosting and happens when:
- Nobody has visited the site in the last 15+ minutes
- It's your first visit after a long break
- The server was restarted

**Solution**: Just wait 30-60 seconds and refresh! ☕

After the initial wake-up, everything works instantly and stays fast as long as people keep using it. If you need instant loading 24/7 with no delays, consider upgrading the Render plan to a paid tier ($7/month removes the sleep behavior).
