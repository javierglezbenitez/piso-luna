/**
 * Civil dates for the API: `YYYY-MM-DD`, no time, no timezone
 * (docs/03-arquitectura.md §8.2). "Today" is resolved in Europe/Madrid
 * because the flat lives there.
 */

const TIMEZONE = "Europe/Madrid";
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * True for a real calendar date in `YYYY-MM-DD` form: `2026-02-31` is false.
 * The check goes through UTC to avoid any local-time shifting.
 */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Today as `YYYY-MM-DD` in Europe/Madrid. ISO dates compare correctly as
 * strings, so callers can just check `spentOn > today` for "future".
 */
export function todayInEuropeMadrid(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const part = (type: string): string =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}
