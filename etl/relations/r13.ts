// R13 Struktur Umur Penduduk (docs/RELASI.md).
// Three parts in one row list, told apart by their value key:
//   population       national, 2025, breakdown { age_group, sex }   -> pyramid
//   dependency_ratio per province, 2025                             -> bar
//   lfpr             per province, February/August                  -> answer and table

import { joinByRegionPeriod } from "../lib/join.ts";
import { type RelationBuild, input } from "./types.ts";

const PYRAMID_SEXES = new Set(["male", "female"]);

export const buildR13: RelationBuild = (inputs) => {
  const population = input(inputs, "population_by_age").observations.filter(
    (row) =>
      row.breakdown?.age_group !== "total" &&
      row.breakdown?.sex !== undefined &&
      PYRAMID_SEXES.has(row.breakdown.sex),
  );
  return {
    rows: joinByRegionPeriod({
      population,
      dependency_ratio: input(inputs, "dependency_ratio").observations,
      lfpr: input(inputs, "labor_force_participation").observations,
    }),
    notes: [
      "Piramida penduduk dan rasio ketergantungan hanya tersedia untuk 2025 (SUPAS). Ditampilkan sebagai potret 1 tahun.",
      "Rasio ketergantungan = penduduk usia 0–14 dan 65+ per 100 penduduk usia 15–64.",
      "TPAK = tingkat partisipasi angkatan kerja (Sakernas Februari dan Agustus).",
    ],
  };
};
