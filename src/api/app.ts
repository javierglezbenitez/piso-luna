import { resolve } from "node:path";
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from "fastify";
import fastifyStatic from "@fastify/static";
import { openDatabase, type Db } from "./db/connection.js";
import { migrate } from "./db/migrate.js";
import {
  ApiError,
  INTERNAL_ERROR_CODE,
  INTERNAL_ERROR_MESSAGE,
  clientErrorBody,
  NOT_FOUND_CODE,
  NOT_FOUND_MESSAGE,
} from "./http/errors.js";
import { registerExpenseRoutes } from "./modules/expenses/routes.js";
import { registerBalanceRoutes } from "./modules/balances/routes.js";

declare module "fastify" {
  interface FastifyInstance {
    db: Db;
  }
}

export interface BuildAppOptions {
  /** SQLite file path; parent directory is created when missing. */
  databasePath: string;
  /** Fastify logger (false in tests). */
  logger?: FastifyServerOptions["logger"];
  /** Static assets root; defaults to `<cwd>/public`. */
  publicDir?: string;
  /** Run pending migrations on startup (default true). */
  applyMigrations?: boolean;
}

const BODY_LIMIT_BYTES = 64 * 1024;

interface HealthBody {
  status: "ok";
  db: "ok";
}

function checkDatabase(db: Db): HealthBody | null {
  try {
    db.prepare("SELECT 1 AS ok").get();
    return { status: "ok", db: "ok" };
  } catch {
    return null;
  }
}

/**
 * Composition root: one connection, one Fastify instance, static page and
 * the MVP health/members routes. T-02 adds expenses and balances here.
 */
export function buildApp(options: BuildAppOptions): FastifyInstance {
  const db = openDatabase(options.databasePath);
  if (options.applyMigrations !== false) {
    migrate(db);
  }

  // Architecture §6: 64 KB request bodies and no client-side caching of /api.
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: BODY_LIMIT_BYTES });
  // The API only accepts JSON bodies; reject text/plain with 415 instead of
  // parsing it as an empty object and reporting misleading field errors.
  app.removeContentTypeParser("text/plain");
  app.decorate("db", db);
  app.addHook("onClose", async () => {
    db.close();
  });
  app.addHook("onSend", (request, reply, payload, done) => {
    // Only the API is uncacheable; static assets keep their own caching.
    if (request.url.startsWith("/api")) {
      void reply.header("cache-control", "no-store");
    }
    done(null, payload);
  });

  app.register(fastifyStatic, {
    root: options.publicDir ?? resolve(process.cwd(), "public"),
    prefix: "/",
  });

  // Health probes: scripts/smoke.mjs checks /health before and after deploys.
  const health = async (_request: FastifyRequest, reply: FastifyReply) => {
    const body = checkDatabase(db);
    return body ?? reply.code(503).send({ status: "error", db: "error" });
  };
  app.get("/health", health);
  app.get("/api/health", health);

  // Read-only members endpoint, consumed by the placeholder page.
  app.get("/api/members", async () => ({
    members: db
      .prepare("SELECT id, name, position FROM members ORDER BY position")
      .all(),
  }));

  // T-02: register GET/POST /api/expenses and GET /api/balances below.
  registerExpenseRoutes(app);
  registerBalanceRoutes(app);

  // One envelope for every failure: {code, message, fields?}. The original
  // 4xx status is kept; unexpected errors are logged and never leak stack
  // traces or SQL to the client.
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      void reply.code(error.statusCode).send(error.toBody());
      return;
    }

    const statusCode =
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      typeof error.statusCode === "number"
        ? error.statusCode
        : 500;
    if (statusCode >= 500) {
      request.log.error(error);
      void reply
        .code(500)
        .send({ code: INTERNAL_ERROR_CODE, message: INTERNAL_ERROR_MESSAGE });
      return;
    }

    // Client errors raised by Fastify itself: 404, 413, 415, 429, bad JSON...
    void reply.code(statusCode).send(clientErrorBody(statusCode));
  });

  // Unknown routes use the same envelope (JSON is fine for HTML paths too).
  app.setNotFoundHandler((_request, reply) => {
    void reply.code(404).send({ code: NOT_FOUND_CODE, message: NOT_FOUND_MESSAGE });
  });

  return app;
}
