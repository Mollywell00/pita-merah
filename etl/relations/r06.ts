// R6 Nilai Tukar Petani dan Kemiskinan Desa (docs/RELASI.md).
// Annual farmer terms of trade (all subsectors) x rural poverty rate, March of the same year.

import { joinByRegionPeriod, selectBreakdown } from "../lib/join.ts";
import { marchAsYear, povertyByArea } from "./poverty.ts";
import { type RelationBuild, input } from "./types.ts";

export const buildR06: RelationBuild = (inputs) => ({
  rows: joinByRegionPeriod({
    ntp: selectBreakdown(input(inputs, "farmer_terms_of_trade").observations, { subsector: "all" }).filter(
      (row) => row.periodType === "year",
    ),
    rural_poverty: marchAsYear(povertyByArea(input(inputs, "poverty_rate").observations, "rural")),
  }),
  notes: [
    "NTP = indeks harga yang diterima petani ÷ indeks harga yang dibayar petani × 100 (2018 = 100). Di atas 100: dibanding 2018, harga yang diterima petani naik lebih cepat daripada harga yang dibayar petani.",
    "NTP memakai angka tahunan. Kemiskinan perdesaan memakai hasil Susenas Maret tahun yang sama.",
  ],
});
