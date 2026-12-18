-- Service usage dashboard schema

CREATE TABLE IF NOT EXISTS services (
  id   SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_usage (
  id          SERIAL PRIMARY KEY,
  usage_date  DATE NOT NULL,
  service_id  INT  NOT NULL REFERENCES services(id),
  region      TEXT NOT NULL,
  requests    INT  NOT NULL CHECK (requests >= 0),
  errors      INT  NOT NULL CHECK (errors >= 0),
  p95_ms      INT,                       -- NULL when missing in source
  cost_usd    NUMERIC(10,2),             -- NULL when invalid in source
  UNIQUE (usage_date, service_id)
);

CREATE INDEX IF NOT EXISTS idx_usage_date ON daily_usage(usage_date);

CREATE TABLE IF NOT EXISTS data_issues (
  id           SERIAL PRIMARY KEY,
  issue_type   TEXT NOT NULL,            -- duplicate | mislabeled | negative_cost | missing_p95
  usage_date   DATE,
  service_raw  TEXT,
  action_taken TEXT NOT NULL,
  raw_row      JSONB NOT NULL
);
