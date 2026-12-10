// Shared data step for the province scatter cards (R1, R6, R11).

import { NATIONAL_CODE, PROVINCES, findRegion } from "@/etl/config/regions";
import type { RelationData } from "@/lib/data-schema";
import type { GlobalFilters } from "@/lib/filters";
import { resolvePeriod } from "@/lib/periods";

type Row = RelationData["rows"][number];

export type ProvincePoint = { key: string; label: string; x: number; y: number };

export type ProvinceScatter = {
  period: string;
  /** Periods with at least one complete province, for the "no data" message. */
  periods: string[];
  points: ProvincePoint[];
  /** Rows of the chosen period: 38 provinces (null values kept) for the table, national first. */
  tableRows: Row[];
  national: Row | undefined;
  /** Selected province, or null for national. */
  selected: { code: string; name: string; point: ProvincePoint | undefined } | null;
};

const isProvince = (code: string) => code !== NATIONAL_CODE;

/** Picks the period (latest in the chosen year) and the complete province points for x and y. */
export function provinceScatter(
  relation: RelationData,
  xKey: string,
  yKey: string,
  filters: GlobalFilters,
): ProvinceScatter | { period: null; periods: string[] } {
  const complete = (row: Row) => row.values[xKey] != null && row.values[yKey] != null;
  const periods = [
    ...new Set(
      relation.rows.filter((row) => isProvince(row.region) && complete(row)).map((row) => row.period),
    ),
  ].sort();
  const period = resolvePeriod(periods, filters.year);
  if (!period) return { period: null, periods };

  const rows = relation.rows.filter((row) => row.period === period && !row.breakdown);
  const byRegion = new Map(rows.map((row) => [row.region, row]));
  const points = rows
    .filter((row) => isProvince(row.region) && complete(row))
    .map((row) => ({
      key: row.region,
      label: regionName(row.region),
      x: row.values[xKey]!,
      y: row.values[yKey]!,
    }));
  const tableRows = PROVINCES.map(
    (province) => byRegion.get(province.code) ?? { region: province.code, period, values: {} },
  );
  const selectedCode = filters.region === NATIONAL_CODE ? null : filters.region;

  return {
    period,
    periods,
    points,
    tableRows,
    national: byRegion.get(NATIONAL_CODE),
    selected: selectedCode
      ? {
          code: selectedCode,
          name: regionName(selectedCode),
          point: points.find((point) => point.key === selectedCode),
        }
      : null,
  };
}

/** Display name of a region code ("9999" -> "Indonesia"). */
export function regionName(code: string): string {
  return findRegion(code)?.name ?? code;
}

export function yearRangeMessage(year: string | null, periods: readonly string[]): string {
  if (periods.length === 0) return "Data belum tersedia.";
  return `Data untuk ${year} tidak tersedia. Pilih tahun ${periods[0].slice(0, 4)}–${periods.at(-1)!.slice(0, 4)}.`;
}
