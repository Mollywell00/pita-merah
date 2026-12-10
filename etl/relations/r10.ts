// R10 Kemakmuran antar Provinsi (docs/RELASI.md). GRDP per capita at current prices.

import { joinByRegionPeriod, selectBreakdown } from "../lib/join.ts";
import { type RelationBuild, input } from "./types.ts";

export const buildR10: RelationBuild = (inputs) => ({
  rows: joinByRegionPeriod({
    grdp_per_capita: selectBreakdown(input(inputs, "grdp_per_capita").observations, {
      price_basis: "current",
    }),
  }),
  notes: [
    "PDRB per kapita atas dasar harga berlaku = PDRB ÷ jumlah penduduk pertengahan tahun.",
    "PDRB per kapita mengukur nilai tambah ekonomi per penduduk, bukan pendapatan rumah tangga.",
  ],
});
