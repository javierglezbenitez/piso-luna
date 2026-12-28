import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";

export type Db = Database.Database;

/**
 * Opens (and creates the parent directory of) a SQLite database with the
 * pragmas the MVP expects: WAL for concurrent reads, foreign keys ON,
 * a 5 s busy timeout and NORMAL sync (durable enough for a local app).
 */
export function openDatabase(databasePath: string): Db {
  if (databasePath !== ":memory:") {
    mkdirSync(dirname(resolve(databasePath)), { recursive: true });
  }

  const db = new Database(databasePath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.pragma("synchronous = NORMAL");
  return db;
}
