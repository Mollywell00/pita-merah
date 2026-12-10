// R10 Kemakmuran antar Provinsi: GRDP per capita at current prices for 38 provinces, one year,
// ranked: a choropleth map (where) above the ranking bars (exact order and values).

import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { ProvinceMap } from "@/components/charts/province-map";
import { answerR10 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatRupiah } from "@/lib/format";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { provinceRanking } from "./province-ranking";
import { regionName, yearRangeMessage } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const BAR_ROW_HEIGHT = 28;

export function R10Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r10");
  const ranking = provinceRanking(relation, "grdp_per_capita", filters);
  if (ranking.year === null) {
    return (
      <RelationNoticeCard
        id="r10"
        className={className}
        message={yearRangeMessage(filters.year, ranking.periods)}
      />
    );
  }
  const { year, provinces, national, bars, tableRows, selected } = ranking;
  const selectedName = selected ? regionName(selected) : "Indonesia";
  const answer = answerR10({ year, provinces, national, selected, selectedName });

  return (
    <RelationCard
      id="r10"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <figure className="flex flex-col gap-4">
          <figcaption className="text-sm font-medium">
            PDRB per kapita atas dasar harga berlaku (rupiah), {year}
            {selected && (
              <span className="font-normal text-muted-foreground"> · disorot: {selectedName}</span>
            )}
          </figcaption>
          <ProvinceMap
            data={bars}
            title={`Peta PDRB per kapita per provinsi, ${year}`}
            description={`Peta choropleth PDRB per kapita atas dasar harga berlaku 38 provinsi, ${year}, dalam 5 kelas kuantil; makin gelap makin tinggi. Satuan: rupiah per orang per tahun.`}
            unit={"rupiah"}
            selected={selected}
          />
          <HorizontalBarChart
            data={bars}
            title={`PDRB per kapita per provinsi, ${year}`}
            description={`Grafik batang PDRB per kapita atas dasar harga berlaku 38 provinsi, ${year}, diurutkan dari tertinggi, dalam rupiah per orang per tahun.`}
            unit="rupiah"
            rowHeight={BAR_ROW_HEIGHT}
            emphasis={selected !== null}
            highlightKey={selected}
          />
        </figure>
      }
      table={
        <DataTable
          caption={`PDRB per kapita atas dasar harga berlaku per provinsi, ${year}`}
          columns={[
            { key: "region", label: "Wilayah" },
            { key: "grdp_per_capita", label: "PDRB per kapita", numeric: true },
          ]}
          rows={tableRows.map((row) => ({
            key: row.region,
            cells: {
              region: regionName(row.region),
              grdp_per_capita:
                row.values.grdp_per_capita == null ? null : formatRupiah(row.values.grdp_per_capita),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={year}
      unit="rupiah per orang per tahun"
      notes={relation.notes}
      csv={relationCsv(tableRows, { values: { grdp_per_capita: "pdrb_per_kapita_harga_berlaku_rupiah" } })}
    />
  );
}
