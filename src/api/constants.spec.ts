import { describe, expect, it } from "vitest";
import { DEFAULT_MEMBERS, GROUP_NAME, normalizeName } from "./constants.js";

// Replaces the old placeholder spec in src/api/health.spec.ts.
// The real HTTP integration test lives in src/api/__tests__/health.spec.ts.
describe("fixed flat constants", () => {
  it("uses the fixed household name", () => {
    expect(GROUP_NAME).toBe("Piso Luna");
  });

  it("keeps Ana, Luis and Bea in stable positions", () => {
    expect(DEFAULT_MEMBERS.map((member) => [member.name, member.position])).toEqual([
      ["Ana", 0],
      ["Luis", 1],
      ["Bea", 2],
    ]);
  });

  it("normalizes names for the UNIQUE(name_norm) constraint", () => {
    expect(normalizeName("  ANÁ ")).toBe("ana");
    expect(normalizeName("Luis")).toBe("luis");
  });
});
