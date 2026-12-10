// Derived indicator: population per province and year.
// population = GRDP (current prices) ÷ GRDP per capita (current prices).
// Both are stored in rupiah, so the result is in persons. See docs/RISET-API.md § 4 (C).

import type { Observation } from "../lib/types.ts";

function isCurrentPrices(row: Observation): boolean {
  return row.breakdown?.price_basis === "current";
}

export function derivePopulation(grdp: Observation[], grdpPerCapita: Observation[]): Observation[] {
  const perCapita = new Map<string, number | null>();
  for (const row of grdpPerCapita) {
    if (isCurrentPrices(row)) perCapita.set(`${row.region}#${row.period}`, row.value);
  }

  const rows: Observation[] = [];
  for (const row of grdp) {
    if (!isCurrentPrices(row)) continue;
    const divisor = perCapita.get(`${row.region}#${row.period}`) ?? null;
    const value =
      row.value === null || divisor === null || divisor === 0 ? null : Math.round(row.value / divisor);
    rows.push({ region: row.region, period: row.period, periodType: row.periodType, value });
  }
  return rows;
}
