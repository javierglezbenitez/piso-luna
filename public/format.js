/**
 * Pure parsing and formatting helpers shared by the page and the unit tests.
 *
 * No DOM access here on purpose: every function is pure and can run in Node.
 * Amounts travel as integer cents (ADR-0003), never as decimals.
 */

/** Upper bound accepted by the API and by the page (999.999,99 €). */
export const MAX_AMOUNT_CENTS = 99_999_999;

/** Spanish messages shown next to the amount field, matching the API. */
export const AMOUNT_REQUIRED_MESSAGE = "Escribe el importe.";
export const AMOUNT_INVALID_MESSAGE = "El importe debe ser mayor que 0,00 €.";
export const AMOUNT_DECIMALS_MESSAGE =
  "Usa como máximo 2 decimales (por ejemplo, 10,50).";
export const AMOUNT_FORMAT_MESSAGE =
  "Introduce un importe válido (por ejemplo, 12,50).";
export const AMOUNT_TOO_LARGE_MESSAGE = "El importe no puede pasar de 999.999,99 €.";

// `es-ES` only groups numbers with 5+ digits by default (minimumGroupingDigits=2).
// The design asks for `1.234,56 €`, so grouping is forced for every thousands.
const CURRENCY_FORMAT = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  useGrouping: "always",
});

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const ONE_DAY_MS = 86_400_000;

/** Node's es-ES currency output uses non-breaking spaces; keep strings stable. */
function withPlainSpaces(value) {
  return value.replace(/[\u00a0\u202f]/g, " ");
}

/**
 * Parses a user-typed amount into integer cents.
 *
 * Accepts "10,50", "10.50", "10", surrounding spaces and a trailing "€".
 * Rejects empty input, zero, negative numbers, more than two decimals and
 * anything that is not a plain number.
 *
 * @param {string} input
 * @returns {number | null} Integer cents, or null when the value is invalid.
 */
export function parseAmountToCents(input) {
  if (typeof input !== "string") {
    return null;
  }

  const cleaned = input.replace(/[\s\u00a0\u202f€]/g, "");
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(cleaned)) {
    return null;
  }

  const [whole, fraction = ""] = cleaned.replace(",", ".").split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));

  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_AMOUNT_CENTS) {
    return null;
  }
  return cents;
}

/**
 * True when the typed amount is a plain positive number above the accepted
 * maximum, so the UI can show the same message as the API instead of
 * claiming that the amount must be greater than zero.
 *
 * @param {string} input
 * @returns {boolean}
 */
export function isAmountAboveMaximum(input) {
  if (typeof input !== "string") {
    return false;
  }
  const cleaned = input.replace(/[\s\u00a0\u202f€]/g, "");
  if (!/^\d+(?:[.,]\d+)?$/.test(cleaned)) {
    return false;
  }
  const value = Number(cleaned.replace(",", "."));
  return Number.isFinite(value) && value > MAX_AMOUNT_CENTS / 100;
}

/**
 * Returns the Spanish validation message for the amount field, or an empty
 * string when the value is valid. Mirrors the API wording where it overlaps.
 *
 * @param {string} input
 * @returns {string}
 */
export function amountErrorMessage(input) {
  if (typeof input !== "string" || input.trim().length === 0) {
    return AMOUNT_REQUIRED_MESSAGE;
  }
  if (parseAmountToCents(input) !== null) {
    return "";
  }
  if (isAmountAboveMaximum(input)) {
    return AMOUNT_TOO_LARGE_MESSAGE;
  }

  const cleaned = input.replace(/[\s\u00a0\u202f€]/g, "");
  if (/^[+-]?\d+[.,]\d{3,}$/.test(cleaned)) {
    return AMOUNT_DECIMALS_MESSAGE;
  }
  if (
    /^[+-]?\d+(?:[.,]\d{1,2})?$/.test(cleaned) &&
    Number(cleaned.replace(",", ".")) <= 0
  ) {
    return AMOUNT_INVALID_MESSAGE;
  }
  return AMOUNT_FORMAT_MESSAGE;
}

/**
 * Formats integer cents as es-ES euros: 123456 -> "1.234,56 €".
 *
 * @param {number} cents
 * @returns {string}
 */
export function formatCents(cents) {
  const amount = Number(cents);
  if (!Number.isFinite(amount)) {
    return "";
  }
  return withPlainSpaces(CURRENCY_FORMAT.format(amount / 100));
}

/**
 * Formats integer cents with an explicit sign: "+20,00 €", "−10,00 €".
 * Zero is shown without a sign.
 *
 * @param {number} cents
 * @returns {string}
 */
export function formatSignedCents(cents) {
  const amount = Number(cents);
  if (!Number.isFinite(amount)) {
    return "";
  }
  if (amount > 0) {
    return `+${formatCents(amount)}`;
  }
  if (amount < 0) {
    return `\u2212${formatCents(Math.abs(amount))}`;
  }
  return formatCents(0);
}

/**
 * Human sentence for a net balance: "te deben 20,00 €", "debes 10,00 €" or
 * "estás en paz". The wording carries the meaning, not the colour.
 *
 * @param {number} netCents
 * @returns {string}
 */
export function balanceText(netCents) {
  const amount = Number(netCents);
  if (!Number.isFinite(amount) || amount === 0) {
    return "estás en paz";
  }
  if (amount > 0) {
    return `te deben ${formatCents(amount)}`;
  }
  return `debes ${formatCents(Math.abs(amount))}`;
}

/**
 * Formats an ISO date ("2026-12-05") as "5 dic 2026".
 *
 * When `todayIso` is provided the function can return "Hoy" or "Ayer".
 * The optional reference keeps the default output deterministic for tests.
 *
 * @param {string} isoDate
 * @param {string} [todayIso]
 * @returns {string}
 */
export function formatDate(isoDate, todayIso) {
  if (typeof isoDate !== "string") {
    return "";
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (match === null) {
    return isoDate;
  }

  const [, year, month, day] = match;
  const utc = Date.UTC(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(utc)) {
    return isoDate;
  }

  if (typeof todayIso === "string") {
    const today = Date.parse(`${todayIso}T00:00:00Z`);
    if (!Number.isNaN(today)) {
      if (utc === today) {
        return "Hoy";
      }
      if (utc === today - ONE_DAY_MS) {
        return "Ayer";
      }
    }
  }

  return SHORT_DATE_FORMAT.format(new Date(utc));
}
