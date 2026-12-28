-- ERPT v1.2.63 Cloud Edition
-- Data is stored as JSON documents to preserve all subject-specific fields.
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS calendars (
  year TEXT PRIMARY KEY NOT NULL,
  json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY NOT NULL,
  json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY NOT NULL,
  source_id TEXT,
  level TEXT,
  subject TEXT,
  target_year INTEGER,
  week INTEGER,
  json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_records_source ON records(source_id);
CREATE INDEX IF NOT EXISTS idx_records_filter ON records(target_year, level, subject, week);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY NOT NULL,
  level TEXT,
  subject TEXT,
  target_year INTEGER,
  json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plans_filter ON plans(target_year, level, subject);

CREATE TABLE IF NOT EXISTS plan_records (
  id TEXT NOT NULL,
  plan_id TEXT NOT NULL,
  ordinal INTEGER NOT NULL,
  json TEXT NOT NULL,
  PRIMARY KEY (plan_id, id)
);
CREATE INDEX IF NOT EXISTS idx_plan_records_plan ON plan_records(plan_id, ordinal);

CREATE TABLE IF NOT EXISTS audit (
  id TEXT PRIMARY KEY NOT NULL,
  at TEXT,
  action TEXT,
  detail TEXT,
  json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit(at);

CREATE TABLE IF NOT EXISTS auth_accounts (
  slot TEXT PRIMARY KEY NOT NULL,
  username TEXT NOT NULL,
  username_key TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('admin','teacher')),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  credential_version INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);


-- Store hashed client identifiers only; never persist raw IP addresses.
CREATE TABLE IF NOT EXISTS auth_login_attempts (
  ip_hash TEXT PRIMARY KEY NOT NULL,
  window_started_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  blocked_until INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_login_attempts_updated ON auth_login_attempts(updated_at);
