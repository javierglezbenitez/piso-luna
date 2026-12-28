import { describe, expect, it } from "vitest";
import { readHost } from "./config.js";

describe("readHost", () => {
  it("defaults to loopback when HOST is unset or blank", () => {
    expect(readHost(undefined)).toBe("127.0.0.1");
    expect(readHost("")).toBe("127.0.0.1");
    expect(readHost("   ")).toBe("127.0.0.1");
  });

  it("keeps an explicit bind address such as Docker's 0.0.0.0", () => {
    expect(readHost("0.0.0.0")).toBe("0.0.0.0");
    expect(readHost("::1")).toBe("::1");
    expect(readHost(" 127.0.0.1 ")).toBe("127.0.0.1");
  });
});
