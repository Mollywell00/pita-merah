// R7 Dampak Harga Pangan (docs/RELASI.md, RISET-API.md § 4 B).
// Two indices with the first month of the rice series = 100:
// - medium rice price at the mill (national only), price ÷ first price × 100;
// - food price index per region, chained from the month-to-month food inflation.
// Scope (owner's decision, Tahap 2c): the rice line stays national; the food line follows the
// province filter. The window is the rice series window (24 months).

import { joinByRegionPeriod, selectBreakdown } from "../lib/join.ts";
import type { Observation } from "../lib/types.ts";
import { INDEX_BASE, chainIndex } from "./prices.ts";
import { type RelationBuild, input } from "./types.ts";

export const RICE_QUALITY = "medium";
const INDEX_DECIMALS = 2;

/** Price ÷ price of the first month × 100. null when the base or the value is missing. */
export function priceIndex(prices: readonly Observation[]): Observation[] {
  const sorted = [...prices].sort((a, b) => a.period.localeCompare(b.period));
  const base = sorted[0]?.value ?? null;
  return sorted.map((row) => ({
    ...row,
    value:
      base === null || base <= 0 || row.value === null
        ? null
        : Number(((row.value / base) * INDEX_BASE).toFixed(INDEX_DECIMALS)),
  }));
}

export const buildR07: RelationBuild = (inputs) => {
  const rice = selectBreakdown(input(inputs, "rice_price_mill").observations, { quality: RICE_QUALITY }).sort(
    (a, b) => a.period.localeCompare(b.period),
  );
  if (rice.length === 0) return { rows: [], notes: [] };
  const first = rice[0].period;
  const last = rice.at(-1)!.period;
  const mtm = selectBreakdown(input(inputs, "food_inflation_mtm").observations, {
    group: "food_beverage_tobacco",
  });
  const foodIndex = chainIndex(mtm, first, INDEX_DECIMALS).filter((row) => row.period <= last);
  return {
    rows: joinByRegionPeriod({
      rice_price: rice,
      rice_index: priceIndex(rice),
      food_index: foodIndex,
    }),
    notes: [
      "Harga beras = rata-rata harga beras kualitas medium di penggilingan. BPS hanya menerbitkan angka nasional.",
      "Indeks harga pangan = inflasi bulanan kelompok makanan, minuman, dan tembakau yang digabung berantai.",
      "Kedua indeks memakai bulan pertama seri harga beras = 100, jadi keduanya dapat dibandingkan pada satu sumbu.",
    ],
  };
};
