// R12 Pendidikan dan Upah (docs/RELASI.md). Wage by education, 2024 on (RISET-API.md § 4 D).

import { joinByRegionPeriod, selectBreakdown } from "../lib/join.ts";
import { type RelationBuild, input } from "./types.ts";

export const R12_FIRST_YEAR = "2024";

export const buildR12: RelationBuild = (inputs) => {
  const wage = selectBreakdown(input(inputs, "avg_wage_by_education").observations, {
    occupation: "total",
  }).filter((row) => row.period >= R12_FIRST_YEAR);
  return {
    rows: joinByRegionPeriod({ wage }),
    notes: [
      "Upah = rata-rata upah/gaji bersih sebulan buruh/karyawan/pegawai (Sakernas Februari dan Agustus).",
      "Data 2016 tidak ditampilkan. Seri berikutnya baru tersedia mulai 2024.",
    ],
  };
};
