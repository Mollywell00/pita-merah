// Shared poverty series for the welfare relations (R1, R3, R6, R11).

import { selectBreakdown } from "../lib/join.ts";
import type { Observation } from "../lib/types.ts";

export type PovertyArea = "total" | "urban" | "rural";

const MARCH = "-03";

/** Poverty rate of one area (total / urban / rural), all rounds (March and September). */
export function povertyByArea(rows: readonly Observation[], area: PovertyArea): Observation[] {
  return selectBreakdown([...rows], { area });
}

/** March round only, with the period shortened to the year ("2025-03" -> "2025") for annual joins. */
export function marchAsYear(rows: readonly Observation[]): Observation[] {
  return rows
    .filter((row) => row.period.endsWith(MARCH))
    .map((row) => ({ ...row, period: row.period.slice(0, 4), periodType: "year" }));
}
