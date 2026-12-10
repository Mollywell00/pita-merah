// R1 Pendidikan dan Kemiskinan (docs/RELASI.md).
// Mean years of schooling (year t) x poverty rate, March of year t, per province.

import { joinByRegionPeriod } from "../lib/join.ts";
import { marchAsYear, povertyByArea } from "./poverty.ts";
import { type RelationBuild, input } from "./types.ts";

export const buildR01: RelationBuild = (inputs) => ({
  rows: joinByRegionPeriod({
    schooling: input(inputs, "mean_years_schooling").observations,
    poverty: marchAsYear(povertyByArea(input(inputs, "poverty_rate").observations, "total")),
  }),
  notes: [
    "Rata-rata lama sekolah = rata-rata jumlah tahun sekolah penduduk umur 15 tahun ke atas.",
    "Persentase penduduk miskin memakai hasil Susenas Maret pada tahun yang sama.",
  ],
});
