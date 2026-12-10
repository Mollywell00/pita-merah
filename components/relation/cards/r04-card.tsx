// R4 Upah dan Harga: nominal wage vs real wage (2022 prices) of the selected region (default:
// national), February and August rounds from 2024. Both lines are in rupiah, so one y-axis.

import { LineChart } from "@/components/charts/line-chart";
import { answerR04 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatNumber, formatPeriod, formatRupiah } from "@/lib/format";
import { relationCsv } from "@/lib/relation-csv";
import { periodToTime } from "@/lib/time-series";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { regionName, yearRangeMessage } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const CADENCE_MONTHS = 6; // February and August
const CPI_DECIMALS = 2;

type Point = { period: string; wage: number; cpi: number; realWage: number };

/** Last round up to the chosen year, and the first round of the same month (Feb -> Feb). */
function comparable(points: readonly Point[], year: string | null): { start: Point; end: Point } | null {
  const pool = year === null ? points : points.filter((point) => point.period.slice(0, 4) <= year);
  const end = pool.at(-1);
  if (!end) return null;
  const month = end.period.slice(5);
  const start = pool.find((point) => point.period.slice(5) === month && point !== end) ?? pool[0];
  return start === end ? null : { start, end };
}

export function R04Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r04");
  const name = regionName(filters.region);
  const rows = relation.rows.filter((row) => row.region === filters.region && !row.breakdown);
  const points: Point[] = rows
    .filter((row) => row.values.wage != null && row.values.cpi != null && row.values.real_wage != null)
    .map((row) => ({
      period: row.period,
      wage: row.values.wage!,
      cpi: row.values.cpi!,
      realWage: row.values.real_wage!,
    }));
  if (points.length === 0) {
    return <RelationNoticeCard id="r04" className={className} message={`Data ${name} tidak tersedia.`} />;
  }
  const periods = points.map((point) => point.period);
  if (filters.year !== null && filters.year < periods[0].slice(0, 4)) {
    return (
      <RelationNoticeCard id="r04" className={className} message={yearRangeMessage(filters.year, periods)} />
    );
  }

  const trend = comparable(points, filters.year);
  const answer = answerR04({ regionName: name, start: trend?.start ?? null, end: trend?.end ?? null });
  // Time axis: from January of the first year to one release after the last period.
  const timeDomain: [number, number] = [
    Number(periods[0].slice(0, 4)),
    periodToTime(periods.at(-1)!) + CADENCE_MONTHS / 12,
  ];
  const range = `${formatPeriod(periods[0], "long")} – ${formatPeriod(periods.at(-1)!, "long")}`;

  return (
    <RelationCard
      id="r04"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <figure className="flex flex-col gap-2">
          <figcaption className="text-sm font-medium">Upah buruh per bulan (rupiah), {name}</figcaption>
          <LineChart
            series={[
              {
                key: "wage",
                label: "Upah nominal",
                color: "var(--viz-1)",
                data: rows.map((row) => ({ period: row.period, value: row.values.wage ?? null })),
              },
              {
                key: "real_wage",
                label: "Upah riil (harga 2022)",
                color: "var(--viz-2)",
                data: rows.map((row) => ({ period: row.period, value: row.values.real_wage ?? null })),
              },
            ]}
            unit="rupiah"
            decimals={0}
            timeDomain={timeDomain}
            cadenceMonths={CADENCE_MONTHS}
            title={`Upah nominal dan upah riil buruh ${name}`}
            description={`Grafik garis upah nominal dan upah riil (harga 2022) buruh ${name}, Februari dan Agustus, ${range}, dalam rupiah per bulan.`}
          />
        </figure>
      }
      table={
        <DataTable
          caption={`Upah nominal, IHK, dan upah riil buruh ${name} per periode`}
          columns={[
            { key: "period", label: "Periode" },
            { key: "wage", label: "Upah nominal", numeric: true },
            { key: "cpi", label: "IHK (2022 = 100)", numeric: true },
            { key: "real_wage", label: "Upah riil (harga 2022)", numeric: true },
          ]}
          rows={[...rows].reverse().map((row) => ({
            key: row.period,
            cells: {
              period: formatPeriod(row.period, "long"),
              wage: row.values.wage == null ? null : formatRupiah(row.values.wage),
              cpi: row.values.cpi == null ? null : formatNumber(row.values.cpi, CPI_DECIMALS),
              real_wage: row.values.real_wage == null ? null : formatRupiah(row.values.real_wage),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={range}
      unit="rupiah per bulan (upah); indeks 2022 = 100 (IHK)"
      notes={relation.notes}
      csv={relationCsv(rows, {
        values: {
          wage: "upah_nominal_rupiah",
          cpi: "ihk_2022_100",
          real_wage: "upah_riil_harga_2022_rupiah",
        },
      })}
    />
  );
}
