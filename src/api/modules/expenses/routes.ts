/**
 * GET/POST /api/expenses. The server computes the split among the existing
 * members in `position` order. Unknown request fields (including `shares`)
 * are rejected by validation: the split is server-owned (backlog T-02).
 */
import type { FastifyInstance } from "fastify";
import { todayInEuropeMadrid } from "../../domain/dates.js";
import { ApiError } from "../../http/errors.js";
import { insertExpense, listExpenses, listMembers } from "./repository.js";
import { parseCreateExpense } from "./validation.js";

export function registerExpenseRoutes(app: FastifyInstance): void {
  app.get("/api/expenses", async () => ({ expenses: listExpenses(app.db) }));

  app.post("/api/expenses", async (request, reply) => {
    const members = listMembers(app.db);
    // Unknown fields (including `shares`) are rejected by validation (T-02).
    const parsed = parseCreateExpense(request.body, {
      memberIds: members.map((member) => member.id),
      today: todayInEuropeMadrid(),
    });

    if (!parsed.ok) {
      throw ApiError.validation(parsed.fields);
    }

    const expense = insertExpense(app.db, {
      concept: parsed.value.concept,
      amountCents: parsed.value.amountCents,
      spentOn: parsed.value.spentOn,
      payerId: parsed.value.payerId,
      participantIds: members.map((member) => member.id),
    });

    return reply.code(201).send({ expense });
  });
}
