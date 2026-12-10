// Shared data step for the province ranking cards (R8, R10): one value per province for one year.

import type { BarDatum } from "@/components/charts/horizontal-bar-chart";
import { NATIONAL_CODE, PROVINCES } from "@/etl/config/regions";
import type { RelationData } from "@/lib/data-schema";
import type { GlobalFilters } from "@/lib/filters";
import { periodsWithData, resolvePeriod } from "@/lib/periods";

type Row = RelationData["rows"][number];

export type ProvinceRanking = {
  year: string;
  /** Provinces with a value, for the answer. */
  provinces: { code: string; name: string; value: number }[];
  national: number | null;
  /** 38 provinces sorted from the highest value; missing values last (shown as "—"). */
  bars: BarDatum[];
  /** National first, then the 38 provinces in code order (null values kept). */
  tableRows: Row[];
  /** Selected province, or null for national. */
  selected: string | null;
};

/** Picks the year (latest with province data, in the chosen year) and ranks the provinces by `key`. */
export function provinceRanking(
  relation: RelationData,
  key: string,
  filters: GlobalFilters,
): ProvinceRanking | { year: null; periods: string[] } {
  const periods = periodsWithData(
    relation.rows.filter((row) => row.region !== NATIONAL_CODE),
    key,
  );
  const year = resolvePeriod(periods, filters.year);
  if (!year) return { year: null, periods };

  const byRegion = new Map(
    relation.rows.filter((row) => row.period === year && !row.breakdown).map((row) => [row.region, row]),
  );
  const valueOf = (code: string) => byRegion.get(code)?.values[key] ?? null;
  const provinces = PROVINCES.filter((province) => valueOf(province.code) !== null).map((province) => ({
    code: province.code,
    name: province.name,
    value: valueOf(province.code)!,
  }));
  const bars = PROVINCES.map((province) => ({
    key: province.code,
    label: province.name,
    value: valueOf(province.code),
  })).sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));

  return {
    year,
    provinces,
    national: valueOf(NATIONAL_CODE),
    bars,
    tableRows: [NATIONAL_CODE, ...PROVINCES.map((province) => province.code)].map(
      (code) => byRegion.get(code) ?? { region: code, period: year, values: {} },
    ),
    selected: filters.region === NATIONAL_CODE ? null : filters.region,
  };
}
