#!/usr/bin/env node
/**
 * tsc only emits .js/.d.ts, so copy the SQL migrations into dist/ after the
 * build. This keeps `npm run build && npm start` working outside Docker.
 */
import { cpSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const from = resolve(root, "src", "api", "db", "migrations");
const to = resolve(root, "dist", "api", "db", "migrations");

mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true });
console.log("copied migrations to dist/api/db/migrations");
