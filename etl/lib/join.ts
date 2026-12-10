// Step 5 helpers: pick series and join indicators on region + period.
// Values stay null when an input has no value. They are never filled with 0.

import type { JoinedRow, Observation } from "./types.ts";

function breakdownKey(breakdown: Record<string, string> | undefined): string {
  if (!breakdown) return "";
  return Object.keys(breakdown)
    .sort()
    .map((key) => `${key}=${breakdown[key]}`)
    .join("|");
}

/**
 * Keeps the rows whose breakdown contains every pair in `match`, and removes those keys.
 * Example: selectBreakdown(grdp, { price_basis: "current" }).
 */
export function selectBreakdown(rows: Observation[], match: Record<string, string>): Observation[] {
  const selected: Observation[] = [];
  for (const row of rows) {
    const breakdown = row.breakdown ?? {};
    if (!Object.entries(match).every(([key, value]) => breakdown[key] === value)) continue;
    const rest = Object.fromEntries(Object.entries(breakdown).filter(([key]) => !(key in match)));
    const base: Observation = {
      region: row.region,
      period: row.period,
      periodType: row.periodType,
      value: row.value,
    };
    selected.push(Object.keys(rest).length > 0 ? { ...base, breakdown: rest } : base);
  }
  return selected;
}

/**
 * Full outer join of several indicators on region + period (+ breakdown).
 * Every row has a value for every input key; a missing input gives null.
 * Inputs must use the same period format: align frequencies before the join.
 */
export function joinByRegionPeriod(inputs: Record<string, Observation[]>): JoinedRow[] {
  const keys = Object.keys(inputs);
  const rows = new Map<string, JoinedRow>();

  for (const key of keys) {
    for (const observation of inputs[key]) {
      const id = `${observation.region}#${observation.period}#${breakdownKey(observation.breakdown)}`;
      let row = rows.get(id);
      if (!row) {
        row = {
          region: observation.region,
          period: observation.period,
          ...(observation.breakdown ? { breakdown: observation.breakdown } : {}),
          values: Object.fromEntries(keys.map((name) => [name, null])),
        };
        rows.set(id, row);
      }
      if (row.values[key] !== null && observation.value !== null) {
        throw new Error(`Duplicate value for "${key}" at ${id}`);
      }
      row.values[key] = observation.value ?? row.values[key];
    }
  }

  return [...rows.values()].sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.region.localeCompare(b.region) ||
      breakdownKey(a.breakdown).localeCompare(breakdownKey(b.breakdown)),
  );
}

/** Rows where every input has a value (e.g. for a scatter plot). */
export function completeRows(rows: JoinedRow[]): JoinedRow[] {
  return rows.filter((row) => Object.values(row.values).every((value) => value !== null));
}
