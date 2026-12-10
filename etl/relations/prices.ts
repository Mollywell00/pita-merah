// Shared price helpers for the purchasing-power relations (R5, R7).
// BPS publishes food inflation as month-to-month percent changes. Chaining them gives a price
// index and a 12-month change. A null month breaks the chain: later values stay null, never 0.

import type { Observation } from "../lib/types.ts";

export const INDEX_BASE = 100;
export const TRAILING_MONTHS = 12;

/** "2025-03" -> "2025-02"; "2025-01" -> "2024-12". */
export function previousMonth(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
}

function round(value: number, decimals: number): number {
  return Number(value.toFixed(decimals));
}

function byRegion(rows: readonly Observation[]): Map<string, Observation[]> {
  const groups = new Map<string, Observation[]>();
  for (const row of rows) {
    const list = groups.get(row.region) ?? [];
    list.push(row);
    groups.set(row.region, list);
  }
  for (const list of groups.values()) list.sort((a, b) => a.period.localeCompare(b.period));
  return groups;
}

/**
 * Chains month-to-month changes into an index per region: `base` = 100, then
 * index(t) = index(t-1) × (1 + change(t) / 100). Months before `base` are dropped.
 * A missing or null month makes that month and every later month null.
 */
export function chainIndex(mtm: readonly Observation[], base: string, decimals = 2): Observation[] {
  const result: Observation[] = [];
  for (const rows of byRegion(mtm).values()) {
    let index: number | null = null;
    let previous: string | null = null;
    for (const row of rows) {
      if (row.period < base) continue;
      if (row.period === base) {
        index = INDEX_BASE;
      } else if (index !== null && previous === previousMonth(row.period) && row.value !== null) {
        index *= 1 + row.value / 100;
      } else {
        index = null;
      }
      previous = row.period;
      result.push({
        region: row.region,
        period: row.period,
        periodType: "month",
        value: index === null ? null : round(index, decimals),
      });
    }
  }
  return result;
}

/**
 * Cumulative change in percent over the `months` months that end at `period`:
 * (Π (1 + change / 100) − 1) × 100. null when any of those months is missing or null.
 */
export function trailingChange(
  mtm: readonly Observation[],
  region: string,
  period: string,
  months = TRAILING_MONTHS,
  decimals = 2,
): number | null {
  const values = new Map(
    mtm.filter((row) => row.region === region).map((row) => [row.period, row.value] as const),
  );
  let factor = 1;
  let month = period;
  for (let step = 0; step < months; step++) {
    const value = values.get(month);
    if (value === undefined || value === null) return null;
    factor *= 1 + value / 100;
    month = previousMonth(month);
  }
  return round((factor - 1) * 100, decimals);
}
