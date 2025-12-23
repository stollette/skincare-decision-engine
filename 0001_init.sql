-- Skincare Decision Engine (SDE) - minimal flexible schema for CSV/JSON-backed datasets
-- D1 (SQLite) schema

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS datasets (
  name TEXT PRIMARY KEY,
  description TEXT,
  source_path TEXT,
  row_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS records (
  dataset TEXT NOT NULL,
  idx INTEGER NOT NULL,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (dataset, idx),
  FOREIGN KEY (dataset) REFERENCES datasets(name) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_records_dataset ON records(dataset);
