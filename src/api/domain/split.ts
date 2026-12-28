/**
 * Exact equal split in integer cents, as specified in
 * docs/03-arquitectura.md §7.1.
 */

export interface Share {
  readonly memberId: number;
  /** Cents this member owes for the expense. */
  readonly shareCents: number;
  /** 0-based position of the participant inside the split order. */
  readonly position: number;
}

/**
 * Splits `amountCents` among `orderedMemberIds` (already sorted by
 * `members.position`).
 *
 * `base = floor(amount / n)`, `remainder = amount % n`; the first `remainder`
 * participants get one extra cent. Guarantees:
 * - the shares always add up to `amountCents`;
 * - `max(share) - min(share) <= 1`;
 * - a 0-cent share only happens in the degenerate case (`amount < n`).
 *
 * Throws `RangeError` on a non-positive/non-integer amount, an empty list or
 * duplicated participant ids: those are programmer errors, not user input.
 */
export function splitEqually(
  amountCents: number,
  orderedMemberIds: readonly number[],
): Share[] {
  const count = orderedMemberIds.length;

  if (count === 0) {
    throw new RangeError("splitEqually requires at least one participant");
  }
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw new RangeError("splitEqually requires a positive integer amount of cents");
  }
  if (new Set(orderedMemberIds).size !== count) {
    throw new RangeError("splitEqually requires unique participant ids");
  }

  const base = Math.floor(amountCents / count);
  const remainder = amountCents % count;

  return orderedMemberIds.map((memberId, position) => ({
    memberId,
    shareCents: base + (position < remainder ? 1 : 0),
    position,
  }));
}
