/**
 * Runtime configuration from environment variables. No secrets live here:
 * the MVP uses a local SQLite file and has no external services.
 */
export interface AppConfig {
  readonly host: string;
  readonly port: number;
  readonly databasePath: string;
  readonly seedDemo: boolean;
  readonly logLevel: string;
  readonly timezone: string;
}

function readPort(raw: string | undefined): number {
  const value = Number(raw ?? "3000");
  return Number.isInteger(value) && value > 0 && value <= 65535 ? value : 3000;
}

/**
 * Local runs bind to loopback by default: the MVP has no auth, so exposing it
 * on all interfaces would let any LAN host read and add expenses. Containers
 * set HOST=0.0.0.0 in docker-compose.yml and publish only on loopback.
 */
export function readHost(raw: string | undefined): string {
  return raw?.trim() || "127.0.0.1";
}

function readBoolean(raw: string | undefined): boolean {
  return raw === "1" || raw?.toLowerCase() === "true";
}

export const config: AppConfig = {
  host: readHost(process.env.HOST),
  port: readPort(process.env.PORT),
  databasePath: process.env.DATABASE_PATH?.trim() || "./data/app.db",
  seedDemo: readBoolean(process.env.SEED_DEMO),
  logLevel: process.env.LOG_LEVEL?.trim() || "info",
  timezone: process.env.TZ?.trim() || "Europe/Madrid",
};
