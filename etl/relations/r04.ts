// R4 Upah dan Harga (docs/RELASI.md).
// Real wage = nominal wage ÷ CPI of the same month × 100, so it is in 2022 prices (CPI 2022 = 100).
// Wage rounds: February and August, 2024 on (the CPI 2022 = 100 series starts in January 2024).

import { joinByRegionPeriod, selectBreakdown } from "../lib/join.ts";
import type { Observation } from "../lib/types.ts";
import { type RelationBuild, input } from "./types.ts";

export const R04_FIRST_YEAR = "2024";

/** Nominal ÷ CPI × 100, rounded to whole rupiah. null when either side is null or missing. */
export function realWage(wage: readonly Observation[], cpi: readonly Observation[]): Observation[] {
  const cpiByKey = new Map(cpi.map((row) => [`${row.region}#${row.period}`, row.value]));
  return wage.map((row) => {
    const index = cpiByKey.get(`${row.region}#${row.period}`) ?? null;
    const value =
      row.value === null || index === null || index <= 0 ? null : Math.round((row.value / index) * 100);
    return { ...row, value };
  });
}

export const buildR04: RelationBuild = (inputs) => {
  const wage = selectBreakdown(input(inputs, "avg_wage").observations, { occupation: "total" }).filter(
    (row) => row.period >= R04_FIRST_YEAR,
  );
  const wagePeriods = new Set(wage.map((row) => `${row.region}#${row.period}`));
  const cpi = input(inputs, "cpi").observations.filter((row) =>
    wagePeriods.has(`${row.region}#${row.period}`),
  );
  return {
    rows: joinByRegionPeriod({ wage, cpi, real_wage: realWage(wage, cpi) }),
    notes: [
      "Upah = rata-rata upah/gaji bersih sebulan buruh/karyawan/pegawai (Sakernas Februari dan Agustus).",
      "Upah riil = upah nominal ÷ IHK bulan yang sama × 100. Hasilnya dalam harga 2022 (IHK 2022 = 100).",
      "Data mulai Februari 2024, karena seri IHK 2022 = 100 baru tersedia mulai Januari 2024.",
    ],
  };
};
