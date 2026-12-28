import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app.js";
import { seed } from "../../db/seed.js";
import { todayInEuropeMadrid } from "../../domain/dates.js";

interface MemberIds {
  readonly ana: number;
  readonly luis: number;
  readonly bea: number;
}

interface ExpenseBody {
  expense: {
    id: number;
    concept: string;
    amountCents: number;
    spentOn: string;
    payerId: number;
    payerName: string;
    createdAt: string;
    shares: { memberId: number; name: string; shareCents: number; position: number }[];
  };
}

interface ErrorBody {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

describe("expenses API (T-02)", () => {
  let app: FastifyInstance;
  let directory: string;
  let members: MemberIds;

  function postExpense(payload: Record<string, unknown>) {
    return app.inject({ method: "POST", url: "/api/expenses", payload });
  }

  function createExpense(payload: Record<string, unknown>) {
    const defaults = { concept: "Compra", amount: 1000, payerId: members.ana };
    return postExpense({ ...defaults, ...payload });
  }

  /** Reads the stored split straight from SQLite for one expense. */
  function storedShares(expenseId: number) {
    return app.db
      .prepare(
        `SELECT SUM(share_cents) AS total,
                MAX(share_cents) AS maxShare,
                MIN(share_cents) AS minShare
           FROM expense_shares
          WHERE expense_id = ?`,
      )
      .get(expenseId) as { total: number; maxShare: number; minShare: number };
  }

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "piso-luna-expenses-"));
    app = buildApp({ databasePath: join(directory, "app.db") });
    seed(app.db);

    const rows = app.db
      .prepare("SELECT id, name FROM members ORDER BY position")
      .all() as { id: number; name: string }[];
    const byName = new Map(rows.map((row) => [row.name, row.id]));
    members = {
      ana: byName.get("Ana") as number,
      luis: byName.get("Luis") as number,
      bea: byName.get("Bea") as number,
    };
  });

  afterEach(async () => {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it("POST /api/expenses returns 201 with server-computed shares 334/333/333", async () => {
    const response = await postExpense({
      concept: "  Compra semanal  ",
      amount: 1000,
      payerId: members.ana,
    });

    expect(response.statusCode).toBe(201);
    const { expense } = response.json<ExpenseBody>();

    expect(expense).toMatchObject({
      concept: "Compra semanal",
      amountCents: 1000,
      payerId: members.ana,
      payerName: "Ana",
      spentOn: todayInEuropeMadrid(),
    });
    expect(expense.id).toEqual(expect.any(Number));
    expect(expense.createdAt).toEqual(expect.any(String));
    expect(expense.shares.map((share) => share.name)).toEqual(["Ana", "Luis", "Bea"]);
    expect(expense.shares.map((share) => share.shareCents)).toEqual([334, 333, 333]);
    expect(expense.shares.map((share) => share.position)).toEqual([0, 1, 2]);
  });

  it("rejects unknown fields (including client-sent shares)", async () => {
    const response = await postExpense({
      concept: "Cena",
      amount: 1000,
      payerId: members.luis,
      shares: [{ memberId: members.bea, shareCents: 1000, position: 0 }],
    });

    expect(response.statusCode).toBe(400);
    const body = response.json<ErrorBody>();
    expect(body.code).toBe("VALIDATION_ERROR");
    expect(body.fields?.shares).toBe("Este campo no está permitido.");
  });

  it("stores shares that add up to the amount and differ by at most one cent", async () => {
    for (const amount of [1, 2, 1000, 99_999_999]) {
      const response = await createExpense({ concept: `Importe ${amount}`, amount });
      expect(response.statusCode).toBe(201);

      const { expense } = response.json<ExpenseBody>();
      const { total, maxShare, minShare } = storedShares(expense.id);

      expect(total, `SUM(share_cents) for amount ${amount}`).toBe(amount);
      expect(maxShare - minShare, `max-min for amount ${amount}`).toBeLessThanOrEqual(1);
    }
  });

  it("gives the single cent to the first member when the amount is 1", async () => {
    const response = await createExpense({ amount: 1 });

    expect(response.statusCode).toBe(201);
    expect(response.json<ExpenseBody>().expense.shares.map((share) => share.shareCents)).toEqual([
      1, 0, 0,
    ]);
    expect(storedShares(response.json<ExpenseBody>().expense.id).total).toBe(1);
  });

  it("keeps SUM(netCents) at 0 across expenses paid by different members", async () => {
    await createExpense({ concept: "Compra", amount: 1000, payerId: members.ana });
    await createExpense({ concept: "Cena", amount: 999, payerId: members.luis });

    const response = await app.inject({ method: "GET", url: "/api/balances" });
    expect(response.statusCode).toBe(200);

    const body = response.json<{ members: { netCents: number }[]; totalNetCents: number }>();
    expect(body.members.reduce((sum, member) => sum + member.netCents, 0)).toBe(0);
    expect(body.totalNetCents).toBe(0);
  });

  it("answers unknown routes with the NOT_FOUND envelope and 404", async () => {
    const missing = await app.inject({ method: "GET", url: "/api/nope" });

    expect(missing.statusCode).toBe(404);
    expect(missing.json<ErrorBody>()).toEqual({
      code: "NOT_FOUND",
      message: "No encontramos ese dato.",
    });
  });

  it("marks API responses as uncacheable with Cache-Control: no-store", async () => {
    const responses = await Promise.all([
      app.inject({ method: "GET", url: "/api/balances" }),
      app.inject({ method: "GET", url: "/api/expenses" }),
    ]);

    for (const response of responses) {
      expect(response.statusCode).toBe(200);
      expect(response.headers["cache-control"]).toBe("no-store");
    }
  });

  it("maps unsupported media types and oversized bodies to their own codes", async () => {
    const unsupported = await app.inject({
      method: "POST",
      url: "/api/expenses",
      headers: { "content-type": "application/xml" },
      payload: "<gasto/>",
    });
    expect(unsupported.statusCode).toBe(415);
    expect(unsupported.json<ErrorBody>().code).toBe("UNSUPPORTED_MEDIA_TYPE");

    const plainText = await app.inject({
      method: "POST",
      url: "/api/expenses",
      headers: { "content-type": "text/plain" },
      payload: JSON.stringify({ concept: "Compra", amount: 1000 }),
    });
    expect(plainText.statusCode).toBe(415);
    expect(plainText.json<ErrorBody>().code).toBe("UNSUPPORTED_MEDIA_TYPE");

    const tooLarge = await postExpense({ concept: "x".repeat(70 * 1024), amount: 1000 });
    expect(tooLarge.statusCode).toBe(413);
    expect(tooLarge.json<ErrorBody>().code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("rejects missing, empty, zero, negative, fractional and non-numeric amounts", async () => {
    const invalidAmounts: (number | string | null | undefined)[] = [
      undefined,
      "",
      null,
      0,
      -100,
      10.5,
      10.005,
      "1000",
    ];

    for (const amount of invalidAmounts) {
      const payload: Record<string, unknown> = { concept: "Cena", payerId: members.ana };
      if (amount !== undefined) payload.amount = amount;

      const response = await postExpense(payload);
      expect(response.statusCode).toBe(400);

      const body = response.json<ErrorBody>();
      expect(body.code).toBe("VALIDATION_ERROR");
      expect(body.fields?.amount).toBe("El importe debe ser mayor que 0,00 €.");
    }
  });

  it("explains when the amount exceeds the 999.999,99 € maximum", async () => {
    const response = await postExpense({
      concept: "Cena",
      amount: 100_000_000,
      payerId: members.ana,
    });

    expect(response.statusCode).toBe(400);
    const body = response.json<ErrorBody>();
    expect(body.code).toBe("VALIDATION_ERROR");
    expect(body.fields?.amount).toBe("El importe no puede pasar de 999.999,99 €.");
  });

  it("rejects an empty concept and one longer than 80 characters", async () => {
    const blank = await postExpense({ concept: "   ", amount: 1000, payerId: members.ana });
    expect(blank.statusCode).toBe(400);
    expect(blank.json<ErrorBody>().fields?.concept).toBe("Escribe un concepto.");

    const missing = await postExpense({ amount: 1000, payerId: members.ana });
    expect(missing.statusCode).toBe(400);
    expect(missing.json<ErrorBody>().fields?.concept).toBe("Escribe un concepto.");

    const tooLong = await postExpense({
      concept: "a".repeat(81),
      amount: 1000,
      payerId: members.ana,
    });
    expect(tooLong.statusCode).toBe(400);
    expect(tooLong.json<ErrorBody>().fields?.concept).toBe(
      "El concepto no puede pasar de 80 caracteres.",
    );

    const exactly80 = await postExpense({
      concept: "b".repeat(80),
      amount: 1000,
      payerId: members.ana,
    });
    expect(exactly80.statusCode).toBe(201);
  });

  it("rejects a payer who is not an existing member", async () => {
    const response = await postExpense({ concept: "Cena", amount: 1000, payerId: 999 });

    expect(response.statusCode).toBe(400);
    const body = response.json<ErrorBody>();
    expect(body.code).toBe("VALIDATION_ERROR");
    expect(body.fields?.payerId).toBe("Elige quién pagó el gasto.");
  });

  it("validates spentOn: real past calendar dates pass, invalid or future ones fail", async () => {
    const invalid = await createExpense({ spentOn: "2026-02-31" });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json<ErrorBody>().fields?.spentOn).toBe("Elige una fecha válida.");

    const malformed = await createExpense({ spentOn: "13/12/2026" });
    expect(malformed.statusCode).toBe(400);
    expect(malformed.json<ErrorBody>().fields?.spentOn).toBe("Elige una fecha válida.");

    const future = await createExpense({ spentOn: "2999-01-01" });
    expect(future.statusCode).toBe(400);
    expect(future.json<ErrorBody>().fields?.spentOn).toBe("La fecha no puede ser futura.");

    const past = await createExpense({ spentOn: "2020-03-15" });
    expect(past.statusCode).toBe(201);
    expect(past.json<ExpenseBody>().expense.spentOn).toBe("2020-03-15");
  });

  it("GET /api/expenses lists the newest expense first", async () => {
    await createExpense({ concept: "Antigua", spentOn: "2020-01-10" });
    await createExpense({ concept: "Media", spentOn: "2020-06-01" });
    await createExpense({ concept: "Reciente", spentOn: "2021-05-02" });
    // Same day: the later insert wins (ORDER BY spent_on DESC, id DESC).
    await createExpense({ concept: "Reciente después", spentOn: "2021-05-02" });

    const response = await app.inject({ method: "GET", url: "/api/expenses" });
    expect(response.statusCode).toBe(200);

    const { expenses } = response.json<{ expenses: ExpenseBody["expense"][] }>();
    expect(expenses.map((expense) => expense.concept)).toEqual([
      "Reciente después",
      "Reciente",
      "Media",
      "Antigua",
    ]);
    expect(expenses.every((expense) => expense.shares.length === 3)).toBe(true);
  });

  it("GET /api/balances adds up paid/owed/net and totals exactly 0", async () => {
    // 30,00 € paid by Ana and split equally: +2000 / -1000 / -1000.
    await postExpense({ concept: "Compra", amount: 3000, payerId: members.ana });

    const response = await app.inject({ method: "GET", url: "/api/balances" });
    expect(response.statusCode).toBe(200);

    const body = response.json<{
      members: {
        memberId: number;
        name: string;
        position: number;
        paidCents: number;
        owedCents: number;
        netCents: number;
      }[];
      totalNetCents: number;
    }>();

    expect(body.members).toEqual([
      {
        memberId: members.ana,
        name: "Ana",
        position: 0,
        paidCents: 3000,
        owedCents: 1000,
        netCents: 2000,
      },
      {
        memberId: members.luis,
        name: "Luis",
        position: 1,
        paidCents: 0,
        owedCents: 1000,
        netCents: -1000,
      },
      {
        memberId: members.bea,
        name: "Bea",
        position: 2,
        paidCents: 0,
        owedCents: 1000,
        netCents: -1000,
      },
    ]);
    expect(body.totalNetCents).toBe(0);
  });

  it("GET /api/balances returns all zeros, total 0, when there are no expenses", async () => {
    const response = await app.inject({ method: "GET", url: "/api/balances" });

    const body = response.json<{ members: { netCents: number }[]; totalNetCents: number }>();
    expect(body.members.map((member) => member.netCents)).toEqual([0, 0, 0]);
    expect(body.totalNetCents).toBe(0);
  });

  it("serves all five T-02 endpoints over real HTTP", async () => {
    const baseUrl = await app.listen({ port: 0, host: "127.0.0.1" });

    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: "ok", db: "ok" });

    const membersResponse = await fetch(`${baseUrl}/api/members`);
    expect(membersResponse.status).toBe(200);
    const { members: listed } = (await membersResponse.json()) as {
      members: { id: number; name: string }[];
    };
    expect(listed.map((member) => member.name)).toEqual(["Ana", "Luis", "Bea"]);

    const created = await fetch(`${baseUrl}/api/expenses`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ concept: "Compra", amount: 1000, payerId: members.ana }),
    });
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as ExpenseBody;
    expect(createdBody.expense.shares.map((share) => share.shareCents)).toEqual([
      334, 333, 333,
    ]);

    const expensesResponse = await fetch(`${baseUrl}/api/expenses`);
    expect(expensesResponse.status).toBe(200);
    const { expenses } = (await expensesResponse.json()) as {
      expenses: ExpenseBody["expense"][];
    };
    expect(expenses).toHaveLength(1);

    const balancesResponse = await fetch(`${baseUrl}/api/balances`);
    expect(balancesResponse.status).toBe(200);
    const balances = (await balancesResponse.json()) as {
      members: { netCents: number }[];
      totalNetCents: number;
    };
    expect(balances.members.reduce((sum, member) => sum + member.netCents, 0)).toBe(0);
    expect(balances.totalNetCents).toBe(0);
  });

  it("returns 500 INTERNAL_ERROR without leaking SQL when the repository fails", async () => {
    // An unexpected failure: the shares table disappears after a write.
    await createExpense({ concept: "Cena" });
    app.db.exec("DROP TABLE expense_shares");

    const response = await app.inject({ method: "GET", url: "/api/expenses" });

    expect(response.statusCode).toBe(500);
    expect(response.json<ErrorBody>()).toEqual({
      code: "INTERNAL_ERROR",
      message: "Algo ha ido mal. Inténtalo de nuevo.",
    });
    expect(response.body).not.toMatch(/SQLITE|SQL|stack|expense_shares/i);
  });
});
