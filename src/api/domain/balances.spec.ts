import { describe, expect, it } from "vitest";
import { computeBalances, type MemberTotals } from "./balances.js";

function totals(overrides: Partial<MemberTotals> & Pick<MemberTotals, "memberId" | "name" | "position">): MemberTotals {
  return { paidCents: 0, owedCents: 0, ...overrides };
}

describe("computeBalances (architecture §7.2)", () => {
  it("gives +20,00 € to Ana and -10,00 € to each flatmate when she pays 30,00 €", () => {
    // 30,00 € paid by Ana, split equally among the three: 1000 cents each.
    const rows: MemberTotals[] = [
      totals({ memberId: 1, name: "Ana", position: 0, paidCents: 3000, owedCents: 1000 }),
      totals({ memberId: 2, name: "Luis", position: 1, paidCents: 0, owedCents: 1000 }),
      totals({ memberId: 3, name: "Bea", position: 2, paidCents: 0, owedCents: 1000 }),
    ];

    const balances = computeBalances(rows);

    expect(balances.members.map((member) => member.netCents)).toEqual([2000, -1000, -1000]);
    expect(balances.totalNetCents).toBe(0);
  });

  it("returns zero balances and a zero total when there are no expenses", () => {
    const rows: MemberTotals[] = [
      totals({ memberId: 1, name: "Ana", position: 0 }),
      totals({ memberId: 2, name: "Luis", position: 1 }),
      totals({ memberId: 3, name: "Bea", position: 2 }),
    ];

    const balances = computeBalances(rows);

    expect(balances.members.map((member) => member.netCents)).toEqual([0, 0, 0]);
    expect(balances.totalNetCents).toBe(0);
  });

  it("computes net as paid minus owed and keeps the total at 0 across several expenses", () => {
    // Expense A: 30,00 € paid by Ana, 1000 cents each.
    // Expense B: 10,00 € paid by Bea, 334/333/333 in position order.
    const rows: MemberTotals[] = [
      totals({ memberId: 2, name: "Luis", position: 1, paidCents: 0, owedCents: 1333 }),
      totals({ memberId: 1, name: "Ana", position: 0, paidCents: 3000, owedCents: 1334 }),
      totals({ memberId: 3, name: "Bea", position: 2, paidCents: 1000, owedCents: 1333 }),
    ];

    const balances = computeBalances(rows);

    expect(balances.members.map((member) => [member.name, member.netCents])).toEqual([
      ["Ana", 1666],
      ["Luis", -1333],
      ["Bea", -333],
    ]);
    expect(balances.totalNetCents).toBe(0);
  });

  it("sorts members by position even when the rows arrive unsorted", () => {
    const rows: MemberTotals[] = [
      totals({ memberId: 3, name: "Bea", position: 2 }),
      totals({ memberId: 1, name: "Ana", position: 0 }),
      totals({ memberId: 2, name: "Luis", position: 1 }),
    ];

    expect(computeBalances(rows).members.map((member) => member.name)).toEqual([
      "Ana",
      "Luis",
      "Bea",
    ]);
  });
});
