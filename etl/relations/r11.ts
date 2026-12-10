// R11 Pertumbuhan Ekonomi dan Kemiskinan (docs/RELASI.md).
// GRDP growth in year t x change in the poverty rate from March t to March t+1, in percentage points.
// The March-to-March window covers most of year t (decision of the project owner, Tahap 2b).

import { joinByRegionPeriod } from "../lib/join.ts";
import type { Observation } from "../lib/types.ts";
import { marchAsYear, povertyByArea } from "./poverty.ts";
import { type RelationBuild, input } from "./types.ts";

const CHANGE_DECIMALS = 2;

/** Poverty in March t+1 minus March t, stored at period t. null when either side is null or missing. */
export function marchToMarchChange(march: readonly Observation[]): {
  start: Observation[];
  end: Observation[];
  change: Observation[];
} {
  const byKey = new Map(march.map((row) => [`${row.region}#${row.period}`, row.value]));
  const start: Observation[] = [];
  const end: Observation[] = [];
  const change: Observation[] = [];
  for (const row of march) {
    const next = String(Number(row.period) + 1);
    if (!byKey.has(`${row.region}#${next}`)) continue; // no March t+1 published yet
    const nextValue = byKey.get(`${row.region}#${next}`) ?? null;
    const delta =
      row.value === null || nextValue === null
        ? null
        : Number((nextValue - row.value).toFixed(CHANGE_DECIMALS));
    start.push(row);
    end.push({ ...row, value: nextValue });
    change.push({ ...row, value: delta });
  }
  return { start, end, change };
}

export const buildR11: RelationBuild = (inputs) => {
  const march = marchAsYear(povertyByArea(input(inputs, "poverty_rate").observations, "total"));
  const poverty = marchToMarchChange(march);
  return {
    rows: joinByRegionPeriod({
      growth: input(inputs, "grdp_growth").observations,
      poverty_change: poverty.change,
      poverty_start: poverty.start,
      poverty_end: poverty.end,
    }),
    notes: [
      "Pertumbuhan ekonomi = laju pertumbuhan PDRB atas dasar harga konstan 2010, tahun t.",
      "Perubahan kemiskinan = persentase penduduk miskin Maret t+1 dikurangi Maret t, dalam poin persen. Angka negatif berarti kemiskinan turun.",
    ],
  };
};
