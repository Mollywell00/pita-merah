// R6 Nilai Tukar Petani dan Kemiskinan Desa: annual NTP x rural poverty rate (March), provinces.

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

const X = { label: "Nilai tukar petani", unit: "index", decimals: 2 } as const;
const Y = { label: "Penduduk miskin perdesaan (%)", unit: "percent", decimals: 2 } as const;

export function R06Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r06");
  const scatter = provinceScatter(relation, "ntp", "rural_poverty", filters);
  if (scatter.period === null) {
    return (
      <RelationNoticeCard
        id="r06"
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
      "provinsi dengan NTP lebih tinggi cenderung punya persentase penduduk miskin perdesaan lebih rendah",
    positive:
      "provinsi dengan NTP lebih tinggi cenderung punya persentase penduduk miskin perdesaan lebih tinggi",
    none: "NTP dan persentase penduduk miskin perdesaan hampir tidak berhubungan antar provinsi",
  });
  if (selected?.point) {
    answer += ` ${selected.name}: NTP ${formatNumber(selected.point.x, 2)} dan ${formatPercent(selected.point.y, 2)} penduduk desa miskin.`;
  } else if (selected) {
    answer += ` Data ${selected.name} untuk ${period} tidak tersedia.`;
  }

  const rows = [...(national ? [national] : []), ...tableRows];
  return (
    <RelationCard
      id="r06"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <ScatterPlot
          data={points}
          x={X}
          y={Y}
          highlightKey={selected?.code ?? null}
          title={`Nilai tukar petani dan persentase penduduk miskin perdesaan per provinsi, ${period}`}
          description={`Grafik sebar ${points.length} provinsi, ${period}. Sumbu mendatar: NTP tahunan. Sumbu tegak: persentase penduduk miskin perdesaan Maret.`}
        />
      }
      table={
        <DataTable
          caption={`NTP dan persentase penduduk miskin perdesaan per provinsi, ${period}`}
          columns={[
            { key: "region", label: "Wilayah" },
            { key: "ntp", label: "NTP", numeric: true },
            { key: "rural", label: "Miskin perdesaan (Maret)", numeric: true },
          ]}
          rows={rows.map((row) => ({
            key: row.region,
            cells: {
              region: regionName(row.region),
              ntp: row.values.ntp == null ? null : formatNumber(row.values.ntp, 2),
              rural: row.values.rural_poverty == null ? null : formatPercent(row.values.rural_poverty, 2),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={`${period} (kemiskinan perdesaan: Maret ${period})`}
      unit="indeks (NTP, 2018 = 100); persen (penduduk miskin perdesaan)"
      notes={relation.notes}
      csv={relationCsv(rows, {
        values: { ntp: "ntp", rural_poverty: "penduduk_miskin_perdesaan_maret_persen" },
      })}
    />
  );
}
