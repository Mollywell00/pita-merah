// R5 Daya Beli Rumah Tangga: food vs non-food share of the poverty line, 38 provinces + Indonesia,
// one round (the latest in the chosen year). Rows sorted by food share; the selected province is
// highlighted. The 12-month food inflation goes into the answer and the table.

import { type StackedDatum, StackedBarChart } from "@/components/charts/stacked-bar-chart";
import { NATIONAL_CODE, PROVINCES } from "@/etl/config/regions";
import { answerR05 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatPercent, formatPeriod, formatRupiah } from "@/lib/format";
import { periodsWithData, resolvePeriod } from "@/lib/periods";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { regionName, yearRangeMessage } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const SHARE_DECIMALS = 2;
const FULL_SHARE = 100;

export function R05Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r05");
  const periods = periodsWithData(
    relation.rows.filter((row) => row.region !== NATIONAL_CODE),
    "food_share",
  );
  const period = resolvePeriod(periods, filters.year);
  if (!period) {
    return (
      <RelationNoticeCard id="r05" className={className} message={yearRangeMessage(filters.year, periods)} />
    );
  }
  const when = formatPeriod(period, "long");
  const byRegion = new Map(
    relation.rows.filter((row) => row.period === period && !row.breakdown).map((row) => [row.region, row]),
  );
  const national = byRegion.get(NATIONAL_CODE);
  const regions = [NATIONAL_CODE, ...PROVINCES.map((province) => province.code)];
  const tableRows = regions.map((code) => byRegion.get(code) ?? { region: code, period, values: {} });
  const share = (code: string) => byRegion.get(code)?.values.food_share ?? null;

  const selectedCode = filters.region === NATIONAL_CODE ? null : filters.region;
  const provinces = PROVINCES.filter((province) => share(province.code) !== null).map((province) => ({
    name: province.name,
    share: share(province.code)!,
  }));
  const inflationRegion = selectedCode ?? NATIONAL_CODE;
  const inflation = byRegion.get(inflationRegion)?.values.food_inflation_12m ?? null;
  const answer = answerR05({
    period,
    national:
      national?.values.food_share != null && national.values.total_line != null
        ? { share: national.values.food_share, total: national.values.total_line }
        : null,
    provinces,
    selected: selectedCode ? { name: regionName(selectedCode), share: share(selectedCode) } : null,
    inflation: inflation === null ? null : { regionName: regionName(inflationRegion), value: inflation },
  });

  // Sorted by food share, largest first; regions without data last.
  const bars: StackedDatum[] = [...tableRows]
    .sort((a, b) => (b.values.food_share ?? -1) - (a.values.food_share ?? -1))
    .map((row) => {
      const food = row.values.food_share ?? null;
      const total = row.values.total_line ?? null;
      return {
        key: row.region,
        label: regionName(row.region),
        values: [food, food === null ? null : Number((FULL_SHARE - food).toFixed(SHARE_DECIMALS))],
        endLabel: formatPercent(food, SHARE_DECIMALS),
        details: total === null ? [] : [`Garis kemiskinan ${formatRupiah(total)} per kapita per bulan`],
      };
    });

  return (
    <RelationCard
      id="r05"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <StackedBarChart
          data={bars}
          segments={[
            { key: "food", label: "Makanan", color: "var(--viz-1)" },
            { key: "nonfood", label: "Bukan makanan", color: "var(--viz-2)" },
          ]}
          unit="percent"
          decimals={SHARE_DECIMALS}
          max={FULL_SHARE}
          highlightKey={selectedCode}
          strongKeys={[NATIONAL_CODE]}
          title={`Porsi makanan dan bukan makanan dalam garis kemiskinan per provinsi, ${when}`}
          description={`Grafik batang bertumpuk ${bars.length} wilayah, ${when}, diurutkan dari porsi makanan terbesar. Setiap batang = 100% garis kemiskinan. Angka di ujung batang = porsi makanan.`}
        />
      }
      table={
        <DataTable
          caption={`Garis kemiskinan makanan dan bukan makanan per provinsi, ${when}`}
          columns={[
            { key: "region", label: "Wilayah" },
            { key: "food_line", label: "GK makanan", numeric: true },
            { key: "nonfood_line", label: "GK bukan makanan", numeric: true },
            { key: "total_line", label: "GK total", numeric: true },
            { key: "food_share", label: "Porsi makanan", numeric: true },
            { key: "food_inflation_12m", label: "Inflasi makanan 12 bulan", numeric: true },
          ]}
          rows={tableRows.map((row) => ({
            key: row.region,
            cells: {
              region: regionName(row.region),
              food_line: row.values.food_line == null ? null : formatRupiah(row.values.food_line),
              nonfood_line: row.values.nonfood_line == null ? null : formatRupiah(row.values.nonfood_line),
              total_line: row.values.total_line == null ? null : formatRupiah(row.values.total_line),
              food_share: row.values.food_share == null ? null : formatPercent(row.values.food_share, 2),
              food_inflation_12m:
                row.values.food_inflation_12m == null
                  ? null
                  : formatPercent(row.values.food_inflation_12m, 2),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={when}
      unit="rupiah per kapita per bulan (garis kemiskinan); persen (porsi dan inflasi)"
      notes={relation.notes}
      csv={relationCsv(tableRows, {
        values: {
          food_line: "garis_kemiskinan_makanan_rupiah",
          nonfood_line: "garis_kemiskinan_bukan_makanan_rupiah",
          total_line: "garis_kemiskinan_total_rupiah",
          food_share: "porsi_makanan_persen",
          food_inflation_12m: "inflasi_makanan_12_bulan_persen",
        },
      })}
    />
  );
}
