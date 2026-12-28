/**
 * Aggregates for GET /api/balances. Balances are never stored: they are two
 * GROUP BY queries joined against the member list (architecture §7.2).
 */
import type { Db } from "../../db/connection.js";
import type { MemberTotals } from "../../domain/balances.js";

const MEMBER_TOTALS_SQL = `
  SELECT m.id                          AS memberId,
         m.name                        AS name,
         m.position                    AS position,
         COALESCE(paid.paid_cents, 0)  AS paidCents,
         COALESCE(owed.owed_cents, 0)  AS owedCents
    FROM members m
    LEFT JOIN (
      SELECT payer_id, SUM(amount_cents) AS paid_cents
        FROM expenses
       GROUP BY payer_id
    ) paid ON paid.payer_id = m.id
    LEFT JOIN (
      SELECT member_id, SUM(share_cents) AS owed_cents
        FROM expense_shares
       GROUP BY member_id
    ) owed ON owed.member_id = m.id
   ORDER BY m.position
`;

/** Paid/owed totals per member in `position` order; members without activity are 0. */
export function listMemberTotals(db: Db): MemberTotals[] {
  return db.prepare(MEMBER_TOTALS_SQL).all() as MemberTotals[];
}
