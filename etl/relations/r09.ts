// R9 Pariwisata dan Ekonomi Daerah (docs/RELASI.md).
// Domestic tourist trips by destination province (annual) × GRDP at current prices.
// Bubble size = star hotel room occupancy rate (TPK).

import { joinByRegionPeriod, selectBreakdown } from "../lib/join.ts";
import { type RelationBuild, input } from "./types.ts";

export const buildR09: RelationBuild = (inputs) => ({
  rows: joinByRegionPeriod({
    trips: input(inputs, "domestic_trips").observations.filter((row) => row.periodType === "year"),
    grdp: selectBreakdown(input(inputs, "grdp").observations, { price_basis: "current" }).filter(
      (row) => row.period >= "2019",
    ),
    hotel_occupancy: input(inputs, "hotel_occupancy").observations.filter((row) => row.period >= "2019"),
  }),
  notes: [
    "Perjalanan wisatawan nusantara menurut provinsi tujuan, jumlah setahun.",
    "Ekonomi daerah = PDRB atas dasar harga berlaku.",
    "Ukuran lingkaran = tingkat penghunian kamar (TPK) hotel bintang, rata-rata setahun.",
    "Kedua sumbu memakai skala logaritma, karena nilai antar provinsi berbeda sampai ratusan kali. Koefisien korelasi juga dihitung pada logaritma kedua nilai.",
  ],
});
