/**
 * Migration runner. Versioned with SQLite's `PRAGMA user_version` so it is
 * safe to call on every boot: it only applies 001_init.sql when the database
 * is older than version 1.
 *
 * Manual run: `npm run db:migrate`
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { config } from "../config.js";
import { openDatabase, type Db } from "./connection.js";

const INIT_SQL = new URL("./migrations/001_init.sql", import.meta.url);
const TARGET_VERSION = 1;

export interface MigrationResult {
  readonly applied: boolean;
  readonly version: number;
}

export function migrate(db: Db): MigrationResult {
  const current = db.pragma("user_version", { simple: true }) as number;
  if (current >= TARGET_VERSION) {
    return { applied: false, version: current };
  }

  const sql = readFileSync(INIT_SQL, "utf8");
  db.transaction(() => {
    db.exec(sql);
    db.pragma(`user_version = ${TARGET_VERSION}`);
  })();

  return { applied: true, version: TARGET_VERSION };
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return fileURLToPath(import.meta.url).toLowerCase() === resolve(entry).toLowerCase();
}

if (isMain()) {
  const db = openDatabase(config.databasePath);
  try {
    const result = migrate(db);
    console.log(
      result.applied
        ? `migrations applied: schema version ${result.version} (${config.databasePath})`
        : `migrations up to date: schema version ${result.version} (${config.databasePath})`,
    );
  } finally {
    db.close();
  }
}
