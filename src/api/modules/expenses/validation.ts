/**
 * Server-side validation for POST /api/expenses. The client validates too
 * (RNF-07), but the server is the only authority: every field is checked here
 * and unknown fields (including `shares`) are rejected.
 */
import { isIsoDate } from "../../domain/dates.js";
import {
  AMOUNT_INVALID_MESSAGE,
  AMOUNT_TOO_LARGE_MESSAGE,
  isAmountAboveMaximum,
  parseAmountCents,
} from "../../domain/money.js";

export const MAX_CONCEPT_LENGTH = 80;

const ALLOWED_FIELDS = new Set(["concept", "amount", "payerId", "spentOn"]);

export const EXPENSE_FIELD_MESSAGES = {
  conceptRequired: "Escribe un concepto.",
  conceptTooLong: `El concepto no puede pasar de ${MAX_CONCEPT_LENGTH} caracteres.`,
  payerRequired: "Elige quién pagó el gasto.",
  spentOnInvalid: "Elige una fecha válida.",
  spentOnFuture: "La fecha no puede ser futura.",
  unknownField: "Este campo no está permitido.",
} as const;

export interface CreateExpenseValues {
  /** Trimmed description, 1..80 characters. */
  readonly concept: string;
  readonly amountCents: number;
  readonly payerId: number;
  readonly spentOn: string;
}

export interface ParseExpenseContext {
  /** Ids of the members that exist right now. */
  readonly memberIds: readonly number[];
  /** Today in Europe/Madrid as `YYYY-MM-DD`. */
  readonly today: string;
}

export type ParseExpenseResult =
  | { readonly ok: true; readonly value: CreateExpenseValues }
  | { readonly ok: false; readonly fields: Record<string, string> };

function asRecord(body: unknown): Record<string, unknown> {
  return typeof body === "object" && body !== null
    ? (body as Record<string, unknown>)
    : {};
}

/**
 * Validates the request body and returns either the clean values or a map of
 * field -> Spanish message for the `fields` member of the error envelope.
 * All invalid fields are reported at once, not just the first one.
 */
export function parseCreateExpense(
  body: unknown,
  context: ParseExpenseContext,
): ParseExpenseResult {
  const input = asRecord(body);
  const fields: Record<string, string> = {};

  // Architecture §6: escrituras rechazan campos desconocidos (se reportan por nombre).
  for (const key of Object.keys(input)) {
    if (!ALLOWED_FIELDS.has(key)) {
      fields[key] = EXPENSE_FIELD_MESSAGES.unknownField;
    }
  }

  const amountCents = parseAmountCents(input.amount);
  if (amountCents === null) {
    fields.amount = isAmountAboveMaximum(input.amount)
      ? AMOUNT_TOO_LARGE_MESSAGE
      : AMOUNT_INVALID_MESSAGE;
  }

  const concept = typeof input.concept === "string" ? input.concept.trim() : "";
  if (concept.length === 0) {
    fields.concept = EXPENSE_FIELD_MESSAGES.conceptRequired;
  } else if (concept.length > MAX_CONCEPT_LENGTH) {
    fields.concept = EXPENSE_FIELD_MESSAGES.conceptTooLong;
  }

  const payerId =
    typeof input.payerId === "number" && Number.isInteger(input.payerId)
      ? input.payerId
      : null;
  if (payerId === null || !context.memberIds.includes(payerId)) {
    fields.payerId = EXPENSE_FIELD_MESSAGES.payerRequired;
  }

  // `spentOn` is optional: missing, null or "" means "today in Madrid".
  const rawSpentOn =
    typeof input.spentOn === "string" ? input.spentOn.trim() : input.spentOn;
  let spentOn = context.today;
  if (rawSpentOn !== undefined && rawSpentOn !== null && rawSpentOn !== "") {
    if (typeof rawSpentOn !== "string" || !isIsoDate(rawSpentOn)) {
      fields.spentOn = EXPENSE_FIELD_MESSAGES.spentOnInvalid;
    } else if (rawSpentOn > context.today) {
      fields.spentOn = EXPENSE_FIELD_MESSAGES.spentOnFuture;
    } else {
      spentOn = rawSpentOn;
    }
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }
  if (amountCents === null || payerId === null) {
    // Unreachable: a null amount/payer always adds a field above.
    return { ok: false, fields: { amount: AMOUNT_INVALID_MESSAGE } };
  }

  return {
    ok: true,
    value: { concept, amountCents, payerId, spentOn },
  };
}
