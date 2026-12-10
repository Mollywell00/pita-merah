// R7 Dampak Harga Pangan: medium rice price at the mill (national) vs the food price index of the
// selected region (default: national). Both are indices with the first month = 100, so one y-axis.
// Scope (owner's decision, Tahap 2c): rice is national only; the food line follows the filter.

import { LineChart } from "@/components/charts/line-chart";
import { NATIONAL_CODE } from "@/etl/config/regions";
import { answerR07 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatNumber, formatPeriod, formatRupiah } from "@/lib/format";
import { relationCsv } from "@/lib/relation-csv";
import { periodToTime } from "@/lib/time-series";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { regionName, yearRangeMessage } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const CADENCE_MONTHS = 1;
const INDEX_DECIMALS = 2;

export function R07Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r07");
  const region = filters.region;
  const national = region === NATIONAL_CODE;
  const name = regionName(region);
  const riceRows = relation.rows.filter((row) => row.region === NATIONAL_CODE && !row.breakdown);
  const foodByPeriod = new Map(
    relation.rows
      .filter((row) => row.region === region && !row.breakdown)
      .map((row) => [row.period, row.values.food_index ?? null]),
  );
  // One row per month of the rice window: national rice values + the food index of the region.
  const rows = riceRows.map((row) => ({
    region,
    period: row.period,
    values: {
      rice_price: row.values.rice_price ?? null,
      rice_index: row.values.rice_index ?? null,
      food_index: foodByPeriod.get(row.period) ?? null,
    },
  }));
  const periods = rows
    .filter((row) => row.values.rice_index !== null || row.values.food_index !== null)
    .map((row) => row.period);
  if (periods.length === 0) {
    return <RelationNoticeCard id="r07" className={className} message={`Data ${name} tidak tersedia.`} />;
  }
  if (filters.year !== null && filters.year < periods[0].slice(0, 4)) {
    return (
      <RelationNoticeCard id="r07" className={className} message={yearRangeMessage(filters.year, periods)} />
    );
  }

  // Answer window: from the first month to the last month up to the chosen year.
  const points = rows
    .filter((row) => filters.year === null || row.period.slice(0, 4) <= filters.year)
    .filter((row) => row.values.rice_index !== null && row.values.food_index !== null)
    .map((row) => ({ period: row.period, rice: row.values.rice_index!, food: row.values.food_index! }));
  const answer = answerR07({ regionName: name, national, points });

  // Time axis: from January of the first year to one release after the last period.
  const timeDomain: [number, number] = [
    Number(periods[0].slice(0, 4)),
    periodToTime(periods.at(-1)!) + CADENCE_MONTHS / 12,
  ];
  const range = `${formatPeriod(periods[0], "long")} – ${formatPeriod(periods.at(-1)!, "long")}`;
  const base = formatPeriod(periods[0], "long");
  const index = (value: number | null) => (value === null ? null : formatNumber(value, INDEX_DECIMALS));

  return (
    <RelationCard
      id="r07"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <figure className="flex flex-col gap-2">
          <figcaption className="text-sm font-medium">
            Indeks harga ({base} = 100): beras nasional dan pangan {name}
          </figcaption>
          <LineChart
            series={[
              {
                key: "rice_index",
                label: "Beras medium di penggilingan (nasional)",
                color: "var(--viz-1)",
                data: rows.map((row) => ({ period: row.period, value: row.values.rice_index })),
              },
              {
                key: "food_index",
                label: `Harga pangan, ${name}`,
                color: "var(--viz-2)",
                data: rows.map((row) => ({ period: row.period, value: row.values.food_index })),
              },
            ]}
            unit="index"
            decimals={INDEX_DECIMALS}
            timeDomain={timeDomain}
            cadenceMonths={CADENCE_MONTHS}
            title={`Indeks harga beras nasional dan indeks harga pangan ${name}`}
            description={`Grafik garis dua indeks bulanan, ${range}, ${base} = 100: harga beras medium di penggilingan (nasional) dan harga kelompok makanan, minuman, dan tembakau ${name}.`}
          />
        </figure>
      }
      table={
        <DataTable
          caption={`Harga beras nasional dan indeks harga pangan ${name} per bulan`}
          columns={[
            { key: "period", label: "Periode" },
            { key: "rice_price", label: "Harga beras (nasional)", numeric: true },
            { key: "rice_index", label: "Indeks beras", numeric: true },
            { key: "food_index", label: `Indeks pangan ${name}`, numeric: true },
          ]}
          rows={[...rows].reverse().map((row) => ({
            key: row.period,
            cells: {
              period: formatPeriod(row.period, "long"),
              rice_price: row.values.rice_price === null ? null : `${formatRupiah(row.values.rice_price)}/kg`,
              rice_index: index(row.values.rice_index),
              food_index: index(row.values.food_index),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={range}
      unit={`indeks ${base} = 100; rupiah per kg (harga beras)`}
      notes={relation.notes}
      csv={relationCsv(rows, {
        values: {
          rice_price: "harga_beras_medium_nasional_rupiah_per_kg",
          rice_index: "indeks_harga_beras_nasional",
          food_index: "indeks_harga_pangan",
        },
      })}
    />
  );
}
