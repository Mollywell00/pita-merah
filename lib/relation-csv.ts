// CSV of relation rows: one CSV row per relation row, raw numbers, region names from the master list.
// Column names are Indonesian; breakdown codes can be replaced with display labels.

import { findRegion } from "@/etl/config/regions";
import type { CsvData } from "./csv";
import type { RelationData } from "./data-schema";

type Row = RelationData["rows"][number];

export type RelationCsvSpec = {
  /** Value key -> CSV column name, in column order. */
  values: Readonly<Record<string, string>>;
  /** Breakdown key -> CSV column name and optional label for the code. */
  breakdowns?: Readonly<Record<string, { header: string; label?: (code: string) => string }>>;
};

export function relationCsv(rows: readonly Row[], spec: RelationCsvSpec): CsvData {
  const breakdowns = Object.entries(spec.breakdowns ?? {});
  const values = Object.entries(spec.values);
  return {
    header: [
      "kode_wilayah",
      "wilayah",
      "periode",
      ...breakdowns.map(([, column]) => column.header),
      ...values.map(([, header]) => header),
    ],
    rows: rows.map((row) => [
      row.region,
      findRegion(row.region)?.name ?? row.region,
      row.period,
      ...breakdowns.map(([key, column]) => {
        const code = row.breakdown?.[key];
        if (code === undefined) return null;
        return column.label ? column.label(code) : code;
      }),
      ...values.map(([key]) => row.values[key] ?? null),
    ]),
  };
}
