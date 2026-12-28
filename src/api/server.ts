/**
 * HTTP entrypoint. Builds the app (which opens SQLite and applies pending
 * migrations), optionally seeds demo members, then listens on HOST
 * (127.0.0.1 by default; containers set HOST=0.0.0.0).
 *
 * SEED_DEMO=1 is the only way to insert demo data automatically; production
 * starts with an empty members table until the seed is run explicitly.
 */
import { buildApp } from "./app.js";
import { config } from "./config.js";
import { seed } from "./db/seed.js";

const app = buildApp({
  databasePath: config.databasePath,
  logger: { level: config.logLevel },
});

if (config.seedDemo) {
  const { inserted } = seed(app.db);
  app.log.info({ inserted }, "demo seed checked");
}

let closing = false;
async function shutdown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  app.log.info({ signal }, "shutting down");
  try {
    await app.close();
    process.exit(0);
  } catch (error) {
    app.log.error(error, "error while shutting down");
    process.exit(1);
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(
    `Piso Luna API ready at http://${config.host}:${config.port} (db: ${config.databasePath})`,
  );
} catch (error) {
  app.log.error(error, "failed to start");
  process.exit(1);
}
