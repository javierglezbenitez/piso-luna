/**
 * Demo seed: creates the fixed flat members (Ana, Luis, Bea). Idempotent:
 * running it twice leaves exactly three rows.
 *
 * Manual run: `npm run seed` (requires `npm run db:migrate` first).
 */
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { config } from "../config.js";
import { DEFAULT_MEMBERS, normalizeName } from "../constants.js";
import { openDatabase, type Db } from "./connection.js";

export interface SeedResult {
  readonly inserted: number;
}

export function seed(db: Db): SeedResult {
  const insert = db.prepare(
    `INSERT INTO members (name, name_norm, position)
     VALUES (?, ?, ?)
     ON CONFLICT DO NOTHING`,
  );

  const inserted = db.transaction(() => {
    let count = 0;
    for (const member of DEFAULT_MEMBERS) {
      const result = insert.run(member.name, normalizeName(member.name), member.position);
      count += result.changes;
    }
    return count;
  })();

  return { inserted };
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return fileURLToPath(import.meta.url).toLowerCase() === resolve(entry).toLowerCase();
}

if (isMain()) {
  const db = openDatabase(config.databasePath);
  try {
    const { inserted } = seed(db);
    console.log(
      inserted === 0
        ? `seed: members already present (${config.databasePath})`
        : `seed: ${inserted} member(s) inserted (${config.databasePath})`,
    );
  } finally {
    db.close();
  }
}
