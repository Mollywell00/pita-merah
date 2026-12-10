// Period selection for the global period filter (a year, or null = latest).

/**
 * Picks the period to show: the latest available period in the chosen year,
 * or the latest period overall when no year is chosen. null = no data for that year.
 * "2025-08" is preferred over "2025-02"; an annual "2025" is used when it is the only one.
 */
export function resolvePeriod(available: readonly string[], year: string | null): string | null {
  const pool = year === null ? available : available.filter((period) => period.slice(0, 4) === year);
  return pool.length === 0 ? null : [...pool].sort().at(-1)!;
}

/** Sorted unique periods of rows whose value key has data. */
export function periodsWithData(
  rows: readonly { period: string; values: Record<string, number | null> }[],
  key: string,
): string[] {
  return [...new Set(rows.filter((row) => row.values[key] != null).map((row) => row.period))].sort();
}
