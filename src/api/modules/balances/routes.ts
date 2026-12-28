/**
 * GET /api/balances: per-member paid/owed/net cents plus the total net, which
 * must be exactly 0 (architecture §7.4, invariant 3).
 */
import type { FastifyInstance } from "fastify";
import { computeBalances } from "../../domain/balances.js";
import { listMemberTotals } from "./repository.js";

export function registerBalanceRoutes(app: FastifyInstance): void {
  app.get("/api/balances", async () => computeBalances(listMemberTotals(app.db)));
}
