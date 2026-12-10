// R3 Kemiskinan dan Pengangguran: poverty rate and open unemployment rate of the selected region
// (default: national) as two small line charts with the same time axis. No dual axis.

import { LineChart } from "@/components/charts/line-chart";
import { NATIONAL_CODE } from "@/etl/config/regions";
import { answerR03 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatPercent, formatPeriod } from "@/lib/format";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { regionName } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const CADENCE_MONTHS = 6; // both series have two rounds a year
const DECIMALS = 2;

type Point = { period: string; value: number };

/** First and last round of the same month, up to the chosen year (e.g. March 2015 -> March 2025). */
function comparable(points: readonly Point[], year: string | null): { start: Point; end: Point } | null {
  const pool = year === null ? points : points.filter((point) => point.period.slice(0, 4) <= year);
  const end = pool.at(-1);
  if (!end) return null;
  const month = end.period.slice(5);
  const start = pool.find((point) => point.period.slice(5) === month);
  return start && start !== end ? { start, end } : null;
}

export function R03Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r03");
  const region = filters.region;
  const name = regionName(region);
  const rows = relation.rows.filter((row) => row.region === region && !row.breakdown);
  const series = (key: string): Point[] =>
    rows
      .filter((row) => row.values[key] != null)
      .map((row) => ({ period: row.period, value: row.values[key]! }));
  const poverty = series("poverty");
  const unemployment = series("unemployment");
  if (poverty.length === 0 && unemployment.length === 0) {
    return <RelationNoticeCard id="r03" className={className} message={`Data ${name} tidak tersedia.`} />;
  }

  const povertyTrend = comparable(poverty, filters.year);
  const unemploymentTrend = comparable(unemployment, filters.year);
  const answer = answerR03({
    regionName: region === NATIONAL_CODE ? "Indonesia" : name,
    poverty: {
      label: "Persentase penduduk miskin",
      start: povertyTrend?.start ?? null,
      end: povertyTrend?.end ?? null,
    },
    unemployment: {
      label: "Tingkat pengangguran terbuka",
      start: unemploymentTrend?.start ?? null,
      end: unemploymentTrend?.end ?? null,
    },
  });

  // Shared time axis: from the first to the year after the last release.
  const years = rows.map((row) => Number(row.period.slice(0, 4)));
  const timeDomain: [number, number] = [Math.min(...years), Math.max(...years) + 1];
  const range = (points: readonly Point[]) =>
    points.length === 0
      ? "—"
      : `${formatPeriod(points[0].period, "long")} – ${formatPeriod(points.at(-1)!.period, "long")}`;
  const percent = (value: number | null | undefined) =>
    value == null ? null : formatPercent(value, DECIMALS);

  return (
    <RelationCard
      id="r03"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <div className="grid gap-6 md:grid-cols-2">
          <figure className="flex flex-col gap-2">
            <figcaption className="text-sm font-medium">Penduduk miskin (%), {name}</figcaption>
            <LineChart
              series={[
                {
                  key: "poverty",
                  label: "Penduduk miskin",
                  color: "var(--viz-1)",
                  data: rows
                    .filter((row) => row.period.endsWith("-03") || row.period.endsWith("-09"))
                    .map((row) => ({ period: row.period, value: row.values.poverty ?? null })),
                },
              ]}
              unit="percent"
              decimals={DECIMALS}
              timeDomain={timeDomain}
              cadenceMonths={CADENCE_MONTHS}
              title={`Persentase penduduk miskin ${name}`}
              description={`Grafik garis persentase penduduk miskin ${name}, Maret dan September, ${range(poverty)}.`}
            />
          </figure>
          <figure className="flex flex-col gap-2">
            <figcaption className="text-sm font-medium">Pengangguran terbuka (%), {name}</figcaption>
            <LineChart
              series={[
                {
                  key: "unemployment",
                  label: "Pengangguran terbuka",
                  color: "var(--viz-1)",
                  data: rows
                    .filter((row) => row.period.endsWith("-02") || row.period.endsWith("-08"))
                    .map((row) => ({ period: row.period, value: row.values.unemployment ?? null })),
                },
              ]}
              unit="percent"
              decimals={DECIMALS}
              timeDomain={timeDomain}
              cadenceMonths={CADENCE_MONTHS}
              title={`Tingkat pengangguran terbuka ${name}`}
              description={`Grafik garis tingkat pengangguran terbuka ${name}, Februari dan Agustus, ${range(unemployment)}.`}
            />
          </figure>
        </div>
      }
      table={
        <DataTable
          caption={`Persentase penduduk miskin dan tingkat pengangguran terbuka ${name} per periode`}
          columns={[
            { key: "period", label: "Periode" },
            { key: "poverty", label: "Penduduk miskin", numeric: true },
            { key: "unemployment", label: "Pengangguran terbuka", numeric: true },
          ]}
          rows={[...rows].reverse().map((row) => ({
            key: row.period,
            cells: {
              period: formatPeriod(row.period, "long"),
              poverty: percent(row.values.poverty),
              unemployment: percent(row.values.unemployment),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={`${range(poverty)} (kemiskinan); ${range(unemployment)} (pengangguran)`}
      unit="persen"
      notes={relation.notes}
      csv={relationCsv(rows, {
        values: { poverty: "penduduk_miskin_persen", unemployment: "tingkat_pengangguran_terbuka_persen" },
      })}
    />
  );
}
