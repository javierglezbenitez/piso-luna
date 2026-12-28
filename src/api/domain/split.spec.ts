import { describe, expect, it } from "vitest";
import { splitEqually } from "./split.js";

// Fixed participant order: member ids do not have to be consecutive, but the
// order passed in must be the `members.position` order (architecture §7.1).
const ANA = 1;
const LUIS = 2;
const BEA = 3;

describe("splitEqually (architecture §7.1)", () => {
  it("splits 10,00 € among three members as 334/333/333", () => {
    expect(splitEqually(1000, [ANA, LUIS, BEA])).toEqual([
      { memberId: ANA, shareCents: 334, position: 0 },
      { memberId: LUIS, shareCents: 333, position: 1 },
      { memberId: BEA, shareCents: 333, position: 2 },
    ]);
  });

  it("gives the only cent to the first member when splitting 1 cent among three", () => {
    const shares = splitEqually(1, [ANA, LUIS, BEA]);
    expect(shares.map((share) => share.shareCents)).toEqual([1, 0, 0]);
  });

  it("numbers positions 0..n-1 following the given member order", () => {
    const shares = splitEqually(100, [BEA, ANA, LUIS]);
    expect(shares).toEqual([
      { memberId: BEA, shareCents: 34, position: 0 },
      { memberId: ANA, shareCents: 33, position: 1 },
      { memberId: LUIS, shareCents: 33, position: 2 },
    ]);
  });

  it("always adds up to the exact amount", () => {
    const amounts = [1, 2, 3, 4, 7, 99, 100, 999, 1000, 1001, 12345, 99_999_999];
    for (const amount of amounts) {
      for (const count of [1, 2, 3]) {
        const ids = Array.from({ length: count }, (_, index) => index + 1);
        const total = splitEqually(amount, ids).reduce(
          (sum, share) => sum + share.shareCents,
          0,
        );
        expect(total).toBe(amount);
      }
    }
  });

  it("never spreads shares by more than one cent", () => {
    for (const amount of [1, 2, 5, 10, 1000, 1001, 12345, 99_999_999]) {
      for (const count of [1, 2, 3]) {
        const ids = Array.from({ length: count }, (_, index) => index + 1);
        const values = splitEqually(amount, ids).map((share) => share.shareCents);
        expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("only produces a zero share when there are fewer cents than members", () => {
    const twoCents = splitEqually(2, [ANA, LUIS, BEA]);
    expect(twoCents.map((share) => share.shareCents)).toEqual([1, 1, 0]);

    const fourCents = splitEqually(4, [ANA, LUIS, BEA]);
    expect(fourCents.map((share) => share.shareCents)).toEqual([2, 1, 1]);
  });

  it("rejects non-positive, fractional amounts and empty or duplicated lists", () => {
    expect(() => splitEqually(0, [ANA])).toThrow(RangeError);
    expect(() => splitEqually(-100, [ANA])).toThrow(RangeError);
    expect(() => splitEqually(10.5, [ANA, LUIS])).toThrow(RangeError);
    expect(() => splitEqually(100, [])).toThrow(RangeError);
    expect(() => splitEqually(100, [ANA, ANA])).toThrow(RangeError);
  });
});
