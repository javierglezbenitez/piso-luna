import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../api/app.js";
import { seed } from "../api/db/seed.js";

/**
 * Static contract of the single page served by the API (T-03), checked without
 * a real browser: HTML shell, ES module entrypoint and the key copy/controls
 * the page and the e2e rely on.
 */
describe("single page served at / (T-03)", () => {
  let app: FastifyInstance;
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "piso-luna-page-"));
    app = buildApp({ databasePath: join(directory, "app.db") });
    seed(app.db);
  });

  afterEach(async () => {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it("serves the HTML page at / with the form, alert slots and footer", async () => {
    const response = await app.inject({ method: "GET", url: "/" });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.body).toContain('<html lang="es">');
    expect(response.body).toContain('id="expense-form"');
    expect(response.body).toContain('id="amount"');
    expect(response.body).toContain('inputmode="decimal"');
    expect(response.body).toContain('id="concept"');
    expect(response.body).toContain('id="payer"');
    expect(response.body).toContain('id="amount-error"');
    expect(response.body).toContain('role="alert"');
    expect(response.body).toContain("La suma de saldos es");
    expect(response.body).toContain('type="module" src="/app.js"');
    expect(response.body).toContain('href="/styles.css"');
  });

  it("serves the plain ES modules and CSS without a frontend build", async () => {
    const [appJs, formatJs, styles] = await Promise.all([
      app.inject({ method: "GET", url: "/app.js" }),
      app.inject({ method: "GET", url: "/format.js" }),
      app.inject({ method: "GET", url: "/styles.css" }),
    ]);

    for (const response of [appJs, formatJs, styles]) {
      expect(response.statusCode).toBe(200);
    }
    expect(appJs.headers["content-type"]).toMatch(/javascript/);
    expect(formatJs.headers["content-type"]).toMatch(/javascript/);
    expect(styles.headers["content-type"]).toContain("text/css");

    // Key copy and endpoints wired by the page script.
    expect(appJs.body).toContain("Todavía no hay gastos. Añade el primero.");
    expect(appJs.body).toContain("Gasto añadido");
    expect(appJs.body).toContain('fetch("/api/expenses"');
    expect(formatJs.body).toContain("formatCents");
  });

  it("answers the page's API calls after an expense is saved", async () => {
    const membersResponse = await app.inject({ method: "GET", url: "/api/members" });
    const members = membersResponse.json().members as { id: number; name: string }[];
    const ana = members.find((member) => member.name === "Ana");
    expect(ana).toBeDefined();

    const created = await app.inject({
      method: "POST",
      url: "/api/expenses",
      payload: { concept: "Compra", amount: 3000, payerId: ana?.id },
    });
    expect(created.statusCode).toBe(201);

    const expenses = (await app.inject({ method: "GET", url: "/api/expenses" })).json();
    expect(expenses.expenses).toHaveLength(1);
    expect(expenses.expenses[0]).toMatchObject({
      concept: "Compra",
      amountCents: 3000,
      payerName: "Ana",
    });

    const balances = (await app.inject({ method: "GET", url: "/api/balances" })).json();
    expect(balances.totalNetCents).toBe(0);
    expect(balances.members.find((member: { name: string }) => member.name === "Ana").netCents).toBe(
      2000,
    );
  });

  it("serves / and the basic flow over real HTTP on a free port", async () => {
    const baseUrl = await app.listen({ port: 0, host: "127.0.0.1" });

    const page = await fetch(`${baseUrl}/`);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toContain("text/html");
    expect(await page.text()).toContain("Piso Luna");

    const membersResponse = await fetch(`${baseUrl}/api/members`);
    const members = ((await membersResponse.json()) as { members: { id: number; name: string }[] })
      .members;
    const ana = members.find((member) => member.name === "Ana");
    expect(ana).toBeDefined();

    const created = await fetch(`${baseUrl}/api/expenses`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ concept: "Compra", amount: 3000, payerId: ana?.id }),
    });
    expect(created.status).toBe(201);

    const balances = (await (await fetch(`${baseUrl}/api/balances`)).json()) as {
      members: { name: string; netCents: number }[];
      totalNetCents: number;
    };
    expect(balances.totalNetCents).toBe(0);
    expect(balances.members.find((member) => member.name === "Ana")?.netCents).toBe(2000);
  });
});
