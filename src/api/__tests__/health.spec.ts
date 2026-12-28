import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../app.js";
import { seed } from "../db/seed.js";

describe("infrastructure smoke (T-01)", () => {
  let app: FastifyInstance;
  let directory: string;

  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), "piso-luna-"));
    app = buildApp({ databasePath: join(directory, "app.db") });
    seed(app.db);
  });

  afterAll(async () => {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it("GET /health returns ok when SQLite answers", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok", db: "ok" });
  });

  it("GET /api/health returns ok when SQLite answers", async () => {
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok", db: "ok" });
  });

  it("GET /api/members lists the three demo members in position order", async () => {
    const response = await app.inject({ method: "GET", url: "/api/members" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      members: [
        { id: expect.any(Number), name: "Ana", position: 0 },
        { id: expect.any(Number), name: "Luis", position: 1 },
        { id: expect.any(Number), name: "Bea", position: 2 },
      ],
    });
  });

  it("seeding twice does not duplicate members", async () => {
    seed(app.db);
    const response = await app.inject({ method: "GET", url: "/api/members" });
    expect(response.json().members).toHaveLength(3);
  });

  it("serves the placeholder page from public/ at /", async () => {
    const response = await app.inject({ method: "GET", url: "/" });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.body).toContain("Piso Luna");
  });
});
