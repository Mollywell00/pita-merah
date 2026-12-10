// R8 Produksi Padi dan Penduduk (docs/RELASI.md, RISET-API.md § 4 C).
// Rice production per person in kg = production (ton) × 1000 ÷ population, per province and year.
// Production: the annual series (var 1498, 2018–2024), then the annual total of the monthly
// series (var 2506) for later years. Population: derived from GRDP ÷ GRDP per capita.

import { joinByRegionPeriod, selectBreakdown } from "../lib/join.ts";
import type { Observation } from "../lib/types.ts";
import { type RelationBuild, input } from "./types.ts";

const KG_PER_TON = 1000;
const KG_DECIMALS = 1;

/** Annual series first; a year from the monthly file is used only when the annual series has no such year. */
export function annualProduction(
  annual: readonly Observation[],
  monthlyFile: readonly Observation[],
): Observation[] {
  const annualYears = new Set(annual.map((row) => row.period));
  const later = monthlyFile.filter((row) => row.periodType === "year" && !annualYears.has(row.period));
  return [...annual, ...later];
}

/** kg per person. null when either side is null or missing, or the population is not positive. */
export function perCapitaKg(
  production: readonly Observation[],
  population: readonly Observation[],
): Observation[] {
  const people = new Map(population.map((row) => [`${row.region}#${row.period}`, row.value]));
  return production.map((row) => {
    const count = people.get(`${row.region}#${row.period}`) ?? null;
    const value =
      row.value === null || count === null || count <= 0
        ? null
        : Number(((row.value * KG_PER_TON) / count).toFixed(KG_DECIMALS));
    return { ...row, value };
  });
}

export const buildR08: RelationBuild = (inputs) => {
  const production = annualProduction(
    selectBreakdown(input(inputs, "rice_production_annual").observations, { measure: "production" }),
    input(inputs, "rice_production_monthly").observations,
  );
  const population = input(inputs, "population").observations;
  return {
    rows: joinByRegionPeriod({
      production,
      population: population.filter((row) => row.period >= "2018"),
      kg_per_capita: perCapitaKg(production, population),
    }),
    notes: [
      "Produksi padi dalam gabah kering giling (GKG). 2018–2024: seri produksi padi tahunan. Tahun berikutnya: angka tahunan dari seri produksi padi bulanan.",
      "Kedua seri produksi berasal dari variabel BPS yang berbeda. Bandingkan angka 2025 dengan tahun sebelumnya secara hati-hati.",
      "Penduduk = PDRB harga berlaku ÷ PDRB per kapita harga berlaku (angka turunan, lihat metodologi).",
      "Produksi per penduduk = produksi (ton) × 1.000 ÷ penduduk, dalam kg per orang per tahun.",
    ],
  };
};
