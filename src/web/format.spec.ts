import { describe, expect, it } from "vitest";

// The page module is plain ESM in public/ with JSDoc types. Vitest executes it
// as-is; TypeScript does not type-check it because `allowJs` is off.
import {
  AMOUNT_DECIMALS_MESSAGE,
  AMOUNT_FORMAT_MESSAGE,
  AMOUNT_INVALID_MESSAGE,
  AMOUNT_REQUIRED_MESSAGE,
  AMOUNT_TOO_LARGE_MESSAGE,
  amountErrorMessage,
  balanceText,
  formatCents,
  formatDate,
  formatSignedCents,
  isAmountAboveMaximum,
  parseAmountToCents,
} from "../../public/format.js";

describe("parseAmountToCents", () => {
  it("accepts a comma as decimal separator", () => {
    expect(parseAmountToCents("10,50")).toBe(1050);
  });

  it("accepts a dot as decimal separator", () => {
    expect(parseAmountToCents("10.50")).toBe(1050);
  });

  it("accepts whole euros, surrounding spaces and the euro suffix", () => {
    expect(parseAmountToCents("10")).toBe(1000);
    expect(parseAmountToCents(" 10,50 € ")).toBe(1050);
  });

  it("returns null for empty, zero, negative and malformed values", () => {
    for (const value of ["", "0", "0,00", "-3", "10,005", "abc"]) {
      expect(parseAmountToCents(value)).toBeNull();
    }
  });

  it("accepts the minimum and maximum allowed amounts", () => {
    expect(parseAmountToCents("0,01")).toBe(1);
    expect(parseAmountToCents("999999,99")).toBe(99_999_999);
    expect(parseAmountToCents("999999.99")).toBe(99_999_999);
  });

  it("does not accept thousands separators in the typed amount", () => {
    expect(parseAmountToCents("1.234,56")).toBeNull();
    expect(parseAmountToCents("999.999,99")).toBeNull();
  });

  it("rejects amounts above 999.999,99 €", () => {
    expect(parseAmountToCents("1000000")).toBeNull();
    expect(parseAmountToCents("1000000,00")).toBeNull();
    expect(parseAmountToCents("1000000,01")).toBeNull();
  });
});

describe("amountErrorMessage", () => {
  it("asks for an amount when the field is empty", () => {
    expect(amountErrorMessage("")).toBe(AMOUNT_REQUIRED_MESSAGE);
    expect(amountErrorMessage("   ")).toBe(AMOUNT_REQUIRED_MESSAGE);
  });

  it("explains non-numeric and wrong-format values", () => {
    expect(amountErrorMessage("abc")).toBe(AMOUNT_FORMAT_MESSAGE);
    expect(amountErrorMessage("1.234,56")).toBe(AMOUNT_FORMAT_MESSAGE);
    expect(AMOUNT_FORMAT_MESSAGE).toBe(
      "Introduce un importe válido (por ejemplo, 12,50).",
    );
  });

  it("explains amounts with more than two decimals", () => {
    expect(amountErrorMessage("10,005")).toBe(AMOUNT_DECIMALS_MESSAGE);
    expect(amountErrorMessage("10.005")).toBe(AMOUNT_DECIMALS_MESSAGE);
    expect(AMOUNT_DECIMALS_MESSAGE).toBe(
      "Usa como máximo 2 decimales (por ejemplo, 10,50).",
    );
  });

  it("explains zero and negative amounts as needing to be greater than zero", () => {
    for (const value of ["0", "0,00", "-5", "-0,01"]) {
      expect(amountErrorMessage(value)).toBe(AMOUNT_INVALID_MESSAGE);
    }
    expect(AMOUNT_INVALID_MESSAGE).toBe("El importe debe ser mayor que 0,00 €.");
  });

  it("reports a too-large amount with the same wording as the API", () => {
    expect(isAmountAboveMaximum("1000000")).toBe(true);
    expect(isAmountAboveMaximum("999999,99")).toBe(false);
    expect(amountErrorMessage("1000000")).toBe(AMOUNT_TOO_LARGE_MESSAGE);
    expect(AMOUNT_TOO_LARGE_MESSAGE).toBe("El importe no puede pasar de 999.999,99 €.");
  });

  it("returns an empty string for valid amounts", () => {
    expect(amountErrorMessage("30,00")).toBe("");
    expect(amountErrorMessage("999999,99")).toBe("");
  });
});

describe("formatCents", () => {
  it("formats integer cents with es-ES grouping and comma", () => {
    expect(formatCents(1234)).toBe("12,34 €");
    expect(formatCents(12345)).toBe("123,45 €");
    expect(formatCents(123456)).toBe("1.234,56 €");
    expect(formatCents(1234567)).toBe("12.345,67 €");
    expect(formatCents(12345678)).toBe("123.456,78 €");
    expect(formatCents(99999999)).toBe("999.999,99 €");
    expect(formatCents(1000)).toBe("10,00 €");
    expect(formatCents(0)).toBe("0,00 €");
  });

  it("formats negative amounts in the locale without losing grouping", () => {
    expect(formatCents(-123456)).toMatch(/^(?:-|\u2212)1\.234,56 €$/u);
  });
});

describe("formatSignedCents", () => {
  it("adds an explicit sign, using a true minus for negatives", () => {
    expect(formatSignedCents(2000)).toBe("+20,00 €");
    expect(formatSignedCents(-1000)).toBe("\u221210,00 €");
  });

  it("shows zero without a sign", () => {
    expect(formatSignedCents(0)).toBe("0,00 €");
  });

  it("keeps es-ES grouping for large signed balances", () => {
    expect(formatSignedCents(123456)).toBe("+1.234,56 €");
    expect(formatSignedCents(-123456)).toBe("\u22121.234,56 €");
  });
});

describe("balanceText", () => {
  it("explains a positive balance", () => {
    expect(balanceText(2000)).toBe("te deben 20,00 €");
  });

  it("explains a negative balance", () => {
    expect(balanceText(-1000)).toBe("debes 10,00 €");
  });

  it("explains a settled balance", () => {
    expect(balanceText(0)).toBe("estás en paz");
  });
});

describe("formatDate", () => {
  it("renders an ISO date with an es-ES short month", () => {
    const formatted = formatDate("2026-12-05");
    expect(formatted).toContain("dic");
    expect(formatted).toContain("2026");
  });

  it("can use today and yesterday when a reference day is given", () => {
    expect(formatDate("2026-12-05", "2026-12-05")).toBe("Hoy");
    expect(formatDate("2026-12-04", "2026-12-05")).toBe("Ayer");
  });
});
