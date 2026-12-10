// R3 Kemiskinan dan Pengangguran (docs/RELASI.md).
// Poverty rate (March / September) and open unemployment rate (February / August), each on its own
// periods. Two small line charts share the time axis; no dual axis (PERATURAN-PROYEK.md § 8.1 rule 1).

import { joinByRegionPeriod } from "../lib/join.ts";
import { povertyByArea } from "./poverty.ts";
import { type RelationBuild, input } from "./types.ts";

export const buildR03: RelationBuild = (inputs) => ({
  rows: joinByRegionPeriod({
    poverty: povertyByArea(input(inputs, "poverty_rate").observations, "total"),
    unemployment: input(inputs, "unemployment_rate").observations,
  }),
  notes: [
    "Kemiskinan diukur pada Maret dan September (Susenas). Pengangguran diukur pada Februari dan Agustus (Sakernas).",
    "BPS tidak merilis angka kemiskinan September 2023. Garis kemiskinan terputus pada periode itu.",
  ],
});
