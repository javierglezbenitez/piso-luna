/**
 * Money rules for the MVP (ADR-0003): amounts travel, are stored and are
 * compared as integer cents. 10,00 € is 1000, never 10.0.
 */

/** Upper bound accepted by the API and by `expenses.amount_cents` (999.999,99 €). */
export const MAX_AMOUNT_CENTS = 99_999_999;

/** Smallest valid expense: one cent. */
export const MIN_AMOUNT_CENTS = 1;

/** Spanish message shown next to the amount field (RNF-07). */
export const AMOUNT_INVALID_MESSAGE = "El importe debe ser mayor que 0,00 €.";

/** Spanish message for amounts above the 999.999,99 € cap. */
export const AMOUNT_TOO_LARGE_MESSAGE = "El importe no puede pasar de 999.999,99 €.";

/**
 * True when the value is a whole number of cents above the accepted maximum,
 * so validation can report a truthful "too large" message instead of
 * "must be greater than 0".
 */
export function isAmountAboveMaximum(value: unknown): boolean {
  return typeof value === "number" && Number.isSafeInteger(value) && value > MAX_AMOUNT_CENTS;
}

/**
 * Validates an amount already expressed in integer cents.
 *
 * Returns the amount when it is a safe positive integer inside the allowed
 * range, otherwise `null`. Strings, floats (`10.005`), NaN and Infinity never
 * pass, so a client cannot smuggle fractional cents past the server.
 */
export function parseAmountCents(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    return null;
  }
  if (value < MIN_AMOUNT_CENTS || value > MAX_AMOUNT_CENTS) {
    return null;
  }
  return value;
}
