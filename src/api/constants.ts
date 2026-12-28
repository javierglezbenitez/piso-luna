/**
 * Fixed flat for the MVP: one household ("Piso Luna") with three demo members.
 * There is no `groups` table (see ADR-0002): the group name is configuration,
 * not data. Positions define the display order and the cent remainder order.
 */
export const GROUP_NAME = "Piso Luna";

export interface DefaultMember {
  readonly name: string;
  readonly position: number;
}

export const DEFAULT_MEMBERS: readonly DefaultMember[] = [
  { name: "Ana", position: 0 },
  { name: "Luis", position: 1 },
  { name: "Bea", position: 2 },
] as const;

/**
 * Stable form of a member name used by the UNIQUE(name_norm) constraint:
 * lowercase, no accents, single spaces. "  ANÁ " -> "ana".
 */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}
