// R8 Produksi Padi dan Penduduk: rice production per person (kg) for 38 provinces, one year,
// ranked: a choropleth map (where) above the ranking bars (exact order and values).

import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { ProvinceMap } from "@/components/charts/province-map";
import { answerR08 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatNumber } from "@/lib/format";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { provinceRanking } from "./province-ranking";
import { regionName, yearRangeMessage } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const BAR_ROW_HEIGHT = 28;
const KG_DECIMALS = 1;

export function R08Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r08");
  const ranking = provinceRanking(relation, "kg_per_capita", filters);
  if (ranking.year === null) {
    return (
      <RelationNoticeCard
        id="r08"
        className={className}
        message={yearRangeMessage(filters.year, ranking.periods)}
      />
    );
  }
  const { year, provinces, national, bars, tableRows, selected } = ranking;
  const selectedName = selected ? regionName(selected) : "Indonesia";
  const answer = answerR08({ year, provinces, national, selected, selectedName });

  return (
    <RelationCard
      id="r08"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <figure className="flex flex-col gap-4">
          <figcaption className="text-sm font-medium">
            Produksi padi per penduduk (kg per orang), {year}
            {selected && (
              <span className="font-normal text-muted-foreground"> · disorot: {selectedName}</span>
            )}
          </figcaption>
          <ProvinceMap
            data={bars}
            title={`Peta produksi padi per penduduk per provinsi, ${year}`}
            description={`Peta choropleth produksi padi per penduduk 38 provinsi, ${year}, dalam 5 kelas kuantil; makin gelap makin tinggi. Satuan: kg gabah kering giling per orang per tahun.`}
            unit={"ratio"}
            decimals={KG_DECIMALS}
            selected={selected}
          />
          <HorizontalBarChart
            data={bars}
            title={`Produksi padi per penduduk per provinsi, ${year}`}
            description={`Grafik batang produksi padi per penduduk 38 provinsi, ${year}, diurutkan dari tertinggi. Satuan: kg gabah kering giling per orang per tahun.`}
            unit="ratio"
            decimals={KG_DECIMALS}
            rowHeight={BAR_ROW_HEIGHT}
            emphasis={selected !== null}
            highlightKey={selected}
          />
        </figure>
      }
      table={
        <DataTable
          caption={`Produksi padi, penduduk, dan produksi per penduduk per provinsi, ${year}`}
          columns={[
            { key: "region", label: "Wilayah" },
            { key: "production", label: "Produksi padi (ton)", numeric: true },
            { key: "population", label: "Penduduk", numeric: true },
            { key: "kg_per_capita", label: "kg per orang", numeric: true },
          ]}
          rows={tableRows.map((row) => ({
            key: row.region,
            cells: {
              region: regionName(row.region),
              production: row.values.production == null ? null : formatNumber(row.values.production),
              population: row.values.population == null ? null : formatNumber(row.values.population),
              kg_per_capita:
                row.values.kg_per_capita == null ? null : formatNumber(row.values.kg_per_capita, KG_DECIMALS),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={year}
      unit="kg gabah kering giling per orang per tahun; ton (produksi); jiwa (penduduk)"
      notes={relation.notes}
      csv={relationCsv(tableRows, {
        values: {
          production: "produksi_padi_ton",
          population: "penduduk_jiwa",
          kg_per_capita: "produksi_padi_kg_per_orang",
        },
      })}
    />
  );
}
