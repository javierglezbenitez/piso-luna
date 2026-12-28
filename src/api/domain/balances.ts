/**
 * Balances derived on read, as specified in docs/03-arquitectura.md §7.2.
 * Nothing is stored: paid and owed come from aggregate queries.
 */

export interface MemberTotals {
  readonly memberId: number;
  readonly name: string;
  readonly position: number;
  /** Sum of `expenses.amount_cents` where this member is the payer. */
  readonly paidCents: number;
  /** Sum of `expense_shares.share_cents` for this member. */
  readonly owedCents: number;
}

export interface MemberBalance extends MemberTotals {
  /** Positive when the flat owes this member money. */
  readonly netCents: number;
}

export interface Balances {
  readonly members: MemberBalance[];
  /** Always 0 while every expense is fully split; exposed so tests/UI can check. */
  readonly totalNetCents: number;
}

/**
 * Turns paid/owed rows into per-member balances sorted by `position`.
 * Every expense adds +amount to its payer and -amount across its shares, so
 * the sum of nets is always exactly 0 (architecture §7.4, invariant 3).
 */
export function computeBalances(totals: readonly MemberTotals[]): Balances {
  const members = [...totals]
    .sort((left, right) => left.position - right.position)
    .map((row) => ({ ...row, netCents: row.paidCents - row.owedCents }));

  const totalNetCents = members.reduce((sum, member) => sum + member.netCents, 0);

  return { members, totalNetCents };
}
