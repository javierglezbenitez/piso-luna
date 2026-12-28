// Moved to src/api/constants.spec.ts (H-07); this file is kept as a pointer because deleting it needs shell permissions.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("keeps the constants spec at its new path", () => {
  expect(existsSync(fileURLToPath(new URL("./constants.spec.ts", import.meta.url)))).toBe(true);
});
