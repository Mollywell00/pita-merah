// R5 Daya Beli Rumah Tangga (docs/RELASI.md, RISET-API.md § 4 A).
// Share of the food poverty line in the total poverty line (food + non-food), per province and round.
// The 12-month food inflation that ends in the same month goes into the answer sentence.

import { joinByRegionPeriod, selectBreakdown } from "../lib/join.ts";
import type { Observation } from "../lib/types.ts";
import { trailingChange } from "./prices.ts";
import { type RelationBuild, input } from "./types.ts";

const SHARE_DECIMALS = 2;

/** Total line and food share (%) for every region + period that has both parts. */
export function foodShare(
  food: readonly Observation[],
  nonfood: readonly Observation[],
): { total: Observation[]; share: Observation[] } {
  const nonfoodByKey = new Map(nonfood.map((row) => [`${row.region}#${row.period}`, row.value]));
  const total: Observation[] = [];
  const share: Observation[] = [];
  for (const row of food) {
    const key = `${row.region}#${row.period}`;
    if (!nonfoodByKey.has(key)) continue;
    const other = nonfoodByKey.get(key) ?? null;
    const sum = row.value === null || other === null ? null : row.value + other;
    total.push({ ...row, value: sum });
    share.push({
      ...row,
      value:
        sum === null || sum <= 0 || row.value === null
          ? null
          : Number(((row.value / sum) * 100).toFixed(SHARE_DECIMALS)),
    });
  }
  return { total, share };
}

export const buildR05: RelationBuild = (inputs) => {
  const food = selectBreakdown(input(inputs, "poverty_line_food").observations, { area: "total" });
  const nonfood = selectBreakdown(input(inputs, "poverty_line_nonfood").observations, { area: "total" });
  const mtm = selectBreakdown(input(inputs, "food_inflation_mtm").observations, {
    group: "food_beverage_tobacco",
  });
  const { total, share } = foodShare(food, nonfood);
  const inflation = total.map((row) => ({
    ...row,
    value: trailingChange(mtm, row.region, row.period),
  }));
  return {
    rows: joinByRegionPeriod({
      food_line: food,
      nonfood_line: nonfood,
      total_line: total,
      food_share: share,
      food_inflation_12m: inflation,
    }),
    notes: [
      "Garis kemiskinan = pengeluaran minimum per kapita per bulan agar tidak tergolong miskin (Susenas Maret dan September), perkotaan dan perdesaan.",
      "Porsi makanan = garis kemiskinan makanan ÷ (garis kemiskinan makanan + non-makanan) × 100.",
      "Inflasi makanan 12 bulan = gabungan inflasi bulanan kelompok makanan, minuman, dan tembakau selama 12 bulan sampai bulan garis kemiskinan. Data inflasi bulanan tersedia mulai Januari 2024.",
    ],
  };
};
