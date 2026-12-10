// R2 Pendidikan dan Pengangguran (docs/RELASI.md).
// Unemployment rate by education (annual, 6 groups) joined with the August count of unemployed
// persons, summed from 9 detailed levels into the same 6 groups.

import { joinByRegionPeriod } from "../lib/join.ts";
import type { Observation } from "../lib/types.ts";
import { type RelationBuild, input } from "./types.ts";

// Detailed levels of var 674 that make up each group of var 1179.
export const R02_GROUPS: Readonly<Record<string, readonly string[]>> = {
  primary_or_less: ["no_school", "primary_incomplete", "primary"],
  junior_high: ["junior_high"],
  senior_high_general: ["senior_high_general"],
  senior_high_vocational: ["senior_high_vocational"],
  diploma: ["diploma"],
  university: ["university"],
};

const COUNT_MONTH = "-08"; // Sakernas August round

/** Sums detailed August counts into groups. A group is null when any of its parts is null or missing. */
export function groupAugustCounts(rows: readonly Observation[]): Observation[] {
  const august = rows.filter((row) => row.period.endsWith(COUNT_MONTH) && row.breakdown?.education);
  const years = [...new Set(august.map((row) => row.period.slice(0, 4)))].sort();
  const grouped: Observation[] = [];
  for (const year of years) {
    for (const [group, parts] of Object.entries(R02_GROUPS)) {
      const values = parts.map(
        (part) =>
          august.find((row) => row.period === `${year}${COUNT_MONTH}` && row.breakdown?.education === part)
            ?.value ?? null,
      );
      const known = values.filter((item): item is number => item !== null);
      const value = known.length === values.length ? known.reduce((sum, item) => sum + item, 0) : null;
      grouped.push({
        region: "9999",
        period: year,
        periodType: "year",
        breakdown: { education: group },
        value,
      });
    }
  }
  return grouped;
}

export const buildR02: RelationBuild = (inputs) => {
  const rate = input(inputs, "unemployment_rate_by_education").observations;
  const unemployed = groupAugustCounts(input(inputs, "unemployed_by_education").observations);
  return {
    rows: joinByRegionPeriod({ rate, unemployed }),
    notes: [
      "Tingkat pengangguran terbuka (TPT) per pendidikan adalah angka tahunan BPS.",
      "Jumlah penganggur memakai hasil Sakernas Agustus. Kelompok “SD ke bawah” = tidak/belum pernah sekolah + tidak tamat SD + SD.",
    ],
  };
};
