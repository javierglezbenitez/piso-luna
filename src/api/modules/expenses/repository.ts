/**
 * Data access for expenses and members. Everything user input reaches the
 * database through this module: the split is computed here with the pure
 * domain function and frozen into `expense_shares` in the same transaction.
 */
import type { Db } from "../../db/connection.js";
import { splitEqually } from "../../domain/split.js";

export interface MemberRow {
  readonly id: number;
  readonly name: string;
  readonly position: number;
}

export interface ExpenseShareDto {
  readonly memberId: number;
  readonly name: string;
  readonly shareCents: number;
  readonly position: number;
}

export interface ExpenseDto {
  readonly id: number;
  readonly concept: string;
  readonly amountCents: number;
  readonly spentOn: string;
  readonly payerId: number;
  readonly payerName: string;
  readonly createdAt: string;
  readonly shares: ExpenseShareDto[];
}

export interface NewExpense {
  readonly concept: string;
  readonly amountCents: number;
  readonly spentOn: string;
  readonly payerId: number;
  /** Participant ids in `members.position` order; the server splits among them. */
  readonly participantIds: readonly number[];
}

interface ExpenseRow {
  readonly id: number;
  readonly concept: string;
  readonly amountCents: number;
  readonly spentOn: string;
  readonly payerId: number;
  readonly payerName: string;
  readonly createdAt: string;
}

interface ShareRow extends ExpenseShareDto {
  readonly expenseId: number;
}

const EXPENSE_SELECT = `
  SELECT e.id           AS id,
         e.description  AS concept,
         e.amount_cents AS amountCents,
         e.spent_on     AS spentOn,
         e.payer_id     AS payerId,
         m.name         AS payerName,
         e.created_at   AS createdAt
    FROM expenses e
    JOIN members m ON m.id = e.payer_id
`;

function placeholders(count: number): string {
  return new Array<string>(count).fill("?").join(", ");
}

/** Loads the shares of the given expenses in one query, grouped by expense. */
function sharesByExpense(
  db: Db,
  expenseIds: readonly number[],
): Map<number, ExpenseShareDto[]> {
  const grouped = new Map<number, ExpenseShareDto[]>();
  if (expenseIds.length === 0) return grouped;

  const rows = db
    .prepare(
      `SELECT s.expense_id  AS expenseId,
              s.member_id   AS memberId,
              m.name        AS name,
              s.share_cents AS shareCents,
              s.position    AS position
         FROM expense_shares s
         JOIN members m ON m.id = s.member_id
        WHERE s.expense_id IN (${placeholders(expenseIds.length)})
        ORDER BY s.expense_id, s.position`,
    )
    .all(...expenseIds) as ShareRow[];

  for (const { expenseId, ...share } of rows) {
    const list = grouped.get(expenseId) ?? [];
    list.push(share);
    grouped.set(expenseId, list);
  }

  return grouped;
}

function toExpenses(db: Db, rows: readonly ExpenseRow[]): ExpenseDto[] {
  const grouped = sharesByExpense(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({ ...row, shares: grouped.get(row.id) ?? [] }));
}

/** Newest first: `spent_on DESC, id DESC` (architecture §8.2). */
export function listExpenses(db: Db): ExpenseDto[] {
  const rows = db
    .prepare(`${EXPENSE_SELECT} ORDER BY e.spent_on DESC, e.id DESC`)
    .all() as ExpenseRow[];
  return toExpenses(db, rows);
}

export function getExpense(db: Db, id: number): ExpenseDto | null {
  const row = db.prepare(`${EXPENSE_SELECT} WHERE e.id = ?`).get(id) as
    | ExpenseRow
    | undefined;
  if (row === undefined) return null;
  return toExpenses(db, [row])[0] ?? null;
}

/**
 * Inserts one expense and its shares inside a single transaction: either the
 * expense and all its shares exist, or nothing is written.
 */
export function insertExpense(db: Db, input: NewExpense): ExpenseDto {
  const shares = splitEqually(input.amountCents, input.participantIds);

  const insertExpenseRow = db.prepare(
    `INSERT INTO expenses (description, amount_cents, spent_on, payer_id)
     VALUES (?, ?, ?, ?)`,
  );
  const insertShareRow = db.prepare(
    `INSERT INTO expense_shares (expense_id, member_id, share_cents, position)
     VALUES (?, ?, ?, ?)`,
  );

  const expenseId = db.transaction(() => {
    const result = insertExpenseRow.run(
      input.concept,
      input.amountCents,
      input.spentOn,
      input.payerId,
    );
    const id = Number(result.lastInsertRowid);
    for (const share of shares) {
      insertShareRow.run(id, share.memberId, share.shareCents, share.position);
    }
    return id;
  })();

  const created = getExpense(db, expenseId);
  if (created === null) {
    throw new Error(`expense ${expenseId} not found right after insert`);
  }
  return created;
}

/** Members in display order; also the participant order for the split. */
export function listMembers(db: Db): MemberRow[] {
  return db
    .prepare(`SELECT id, name, position FROM members ORDER BY position`)
    .all() as MemberRow[];
}

export function getMember(db: Db, id: number): MemberRow | null {
  const row = db
    .prepare(`SELECT id, name, position FROM members WHERE id = ?`)
    .get(id) as MemberRow | undefined;
  return row ?? null;
}
