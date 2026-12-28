-- 001_init.sql — MVP schema for the fixed flat "Piso Luna".
-- Money is stored as INTEGER cents (ADR-0003). No groups table: one flat only.

CREATE TABLE IF NOT EXISTS members (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  name_norm  TEXT    NOT NULL UNIQUE,
  position   INTEGER NOT NULL UNIQUE,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  description  TEXT    NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 80),
  amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 1 AND 99999999),
  spent_on     TEXT    NOT NULL CHECK (spent_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  payer_id     INTEGER NOT NULL REFERENCES members (id) ON DELETE RESTRICT,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_expenses_spent_on
  ON expenses (spent_on DESC, id DESC);

CREATE TABLE IF NOT EXISTS expense_shares (
  expense_id  INTEGER NOT NULL REFERENCES expenses (id) ON DELETE CASCADE,
  member_id   INTEGER NOT NULL REFERENCES members (id) ON DELETE RESTRICT,
  share_cents INTEGER NOT NULL CHECK (share_cents >= 0),
  position    INTEGER NOT NULL,
  PRIMARY KEY (expense_id, member_id),
  UNIQUE (expense_id, position)
);
