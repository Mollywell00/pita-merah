// Indicator catalog for /metodologi and /kalender: how often each indicator comes out,
// its newest period, the BPS update date, and the relations that use it. Pure functions.

import type { RelationId } from "@/etl/lib/types";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
/** Only recent periods decide the cadence: old series sometimes had another rhythm. */
const CADENCE_YEARS = 3;

function joinWords(words: readonly string[]): string {
  return words.length <= 2 ? words.join(" dan ") : `${words.slice(0, -1).join(", ")}, dan ${words.at(-1)}`;
}

/**
 * How often an indicator comes out, from its periods: "Bulanan", "Tahunan",
 * "Februari dan Agustus" (two survey rounds a year), or "Tahunan (Maret)".
 */
export function cadenceOf(periods: readonly string[]): string {
  if (periods.length === 0) return "—";
  const newestYear = Math.max(...periods.map((period) => Number(period.slice(0, 4))));
  const recent = periods.filter((period) => Number(period.slice(0, 4)) > newestYear - CADENCE_YEARS);
  const months = [
    ...new Set(
      recent.filter((period) => /^\d{4}-\d{2}$/.test(period)).map((period) => Number(period.slice(5))),
    ),
  ].sort((a, b) => a - b);
  if (months.length === 0) {
    if (recent.some((period) => /-Q\d$/.test(period))) return "Triwulanan";
    if (recent.some((period) => /-S\d$/.test(period))) return "Semesteran";
    return "Tahunan";
  }
  if (months.length >= 12) return "Bulanan";
  const names = months.map((month) => MONTH_NAMES[month - 1]);
  return months.length === 1 ? `Tahunan (${names[0]})` : joinWords(names);
}

export type CatalogInput = {
  id: string;
  title: string;
  bpsVar: number | null;
  latestPeriod: string | null;
  releasedAt: string | null;
  fetchedAt: string;
};

export type CatalogRow = CatalogInput & { cadence: string; relations: RelationId[] };

/**
 * One row per indicator, newest BPS update first (no date last). `periodsOf` gives the periods of
 * one indicator; `relations` lists which indicators each relation reads.
 */
export function buildCatalog(
  indicators: readonly CatalogInput[],
  periodsOf: (id: string) => readonly string[],
  relations: readonly { id: RelationId; indicators: readonly string[] }[],
): CatalogRow[] {
  return indicators
    .map((indicator) => ({
      ...indicator,
      cadence: cadenceOf(periodsOf(indicator.id)),
      relations: relations
        .filter((relation) => relation.indicators.includes(indicator.id))
        .map((relation) => relation.id),
    }))
    .sort(
      (a, b) =>
        (b.releasedAt ?? "").localeCompare(a.releasedAt ?? "") || a.title.localeCompare(b.title, "id"),
    );
}

/** "R4, R12" for display. */
export function relationLabels(ids: readonly RelationId[]): string {
  return ids.map((id) => `R${Number(id.slice(1))}`).join(", ");
}
