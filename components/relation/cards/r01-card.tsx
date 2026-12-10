// R1 Pendidikan dan Kemiskinan: mean years of schooling x poverty rate (March), 38 provinces.

import { ScatterPlot } from "@/components/charts/scatter-plot";
import { answerCorrelation } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatNumber, formatPercent } from "@/lib/format";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { provinceScatter, regionName, yearRangeMessage } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const X = { label: "Rata-rata lama sekolah (tahun)", unit: "year", decimals: 2 } as const;
const Y = { label: "Penduduk miskin (%)", unit: "percent", decimals: 2 } as const;

export function R01Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r01");
  const scatter = provinceScatter(relation, "schooling", "poverty", filters);
  if (scatter.period === null) {
    return (
      <RelationNoticeCard
        id="r01"
        className={className}
        message={yearRangeMessage(filters.year, scatter.periods)}
      />
    );
  }
  const { period, points, tableRows, national, selected } = scatter;

  let answer = answerCorrelation({
    when: period,
    pairs: points,
    negative:
      "provinsi dengan rata-rata lama sekolah lebih tinggi cenderung punya persentase penduduk miskin lebih rendah",
    positive:
      "provinsi dengan rata-rata lama sekolah lebih tinggi cenderung punya persentase penduduk miskin lebih tinggi",
    none: "rata-rata lama sekolah dan persentase penduduk miskin hampir tidak berhubungan antar provinsi",
  });
  if (selected?.point) {
    answer += ` ${selected.name}: ${formatNumber(selected.point.x, 2)} tahun dan ${formatPercent(selected.point.y, 2)} penduduk miskin.`;
  } else if (selected) {
    answer += ` Data ${selected.name} untuk ${period} tidak tersedia.`;
  }

  const rows = [...(national ? [national] : []), ...tableRows];
  return (
    <RelationCard
      id="r01"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <ScatterPlot
          data={points}
          x={X}
          y={Y}
          highlightKey={selected?.code ?? null}
          title={`Rata-rata lama sekolah dan persentase penduduk miskin per provinsi, ${period}`}
          description={`Grafik sebar ${points.length} provinsi, ${period}. Sumbu mendatar: rata-rata lama sekolah dalam tahun. Sumbu tegak: persentase penduduk miskin Maret.`}
        />
      }
      table={
        <DataTable
          caption={`Rata-rata lama sekolah dan persentase penduduk miskin per provinsi, ${period}`}
          columns={[
            { key: "region", label: "Wilayah" },
            { key: "schooling", label: "Rata-rata lama sekolah", numeric: true },
            { key: "poverty", label: "Penduduk miskin (Maret)", numeric: true },
          ]}
          rows={rows.map((row) => ({
            key: row.region,
            cells: {
              region: regionName(row.region),
              schooling:
                row.values.schooling == null ? null : `${formatNumber(row.values.schooling, 2)} tahun`,
              poverty: row.values.poverty == null ? null : formatPercent(row.values.poverty, 2),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={`${period} (kemiskinan: Maret ${period})`}
      unit="tahun (lama sekolah); persen (penduduk miskin)"
      notes={relation.notes}
      csv={relationCsv(rows, {
        values: { schooling: "rata_rata_lama_sekolah_tahun", poverty: "penduduk_miskin_maret_persen" },
      })}
    />
  );
}
