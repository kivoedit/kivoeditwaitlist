-- KivoEdit waitlist — Cloudflare D1 (SQLite) schema.
-- Apply with: wrangler d1 execute kivoedit-waitlist --remote --file=./schema.sql
CREATE TABLE IF NOT EXISTS waitlist (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  instagram  TEXT NOT NULL DEFAULT '',
  creates    TEXT NOT NULL,
  page       TEXT NOT NULL DEFAULT '',
  referrer   TEXT NOT NULL DEFAULT '',
  ip_hash    TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_waitlist_created_at ON waitlist (created_at);
CREATE INDEX IF NOT EXISTS idx_waitlist_ip_hash_created ON waitlist (ip_hash, created_at);
