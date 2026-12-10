// R11 Pertumbuhan Ekonomi dan Kemiskinan: GRDP growth in year t x change in poverty rate
// from March t to March t+1 (percentage points), provinces.

import { ScatterPlot } from "@/components/charts/scatter-plot";
import { answerCorrelation } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatPercent, formatPoints } from "@/lib/format";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { provinceScatter, regionName, yearRangeMessage } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const X = { label: "Pertumbuhan ekonomi (%)", unit: "percent", decimals: 2 } as const;
const Y = { label: "Perubahan kemiskinan (poin)", unit: "percentage_point", decimals: 2 } as const;

export function R11Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r11");
  const scatter = provinceScatter(relation, "growth", "poverty_change", filters);
  if (scatter.period === null) {
    return (
      <RelationNoticeCard
        id="r11"
        className={className}
        message={yearRangeMessage(filters.year, scatter.periods)}
      />
    );
  }
  const { period, points, tableRows, national, selected } = scatter;
  const next = String(Number(period) + 1);
  const window = `Maret ${period} → Maret ${next}`;

  let answer = answerCorrelation({
    when: `${period} (kemiskinan ${window})`,
    pairs: points,
    negative:
      "provinsi yang ekonominya tumbuh lebih cepat cenderung mengalami penurunan kemiskinan yang lebih besar",
    positive:
      "provinsi yang ekonominya tumbuh lebih cepat cenderung mengalami penurunan kemiskinan yang lebih kecil, atau kenaikan",
    none: "laju pertumbuhan ekonomi dan perubahan kemiskinan hampir tidak berhubungan antar provinsi",
  });
  if (selected?.point) {
    answer += ` ${selected.name}: ekonomi tumbuh ${formatPercent(selected.point.x, 2)}, kemiskinan berubah ${formatPoints(selected.point.y)}.`;
  } else if (selected) {
    answer += ` Data ${selected.name} untuk periode ini tidak tersedia.`;
  }

  const rows = [...(national ? [national] : []), ...tableRows];
  const percent = (value: number | null | undefined) => (value == null ? null : formatPercent(value, 2));
  return (
    <RelationCard
      id="r11"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <ScatterPlot
          data={points}
          x={X}
          y={Y}
          zeroLine
          highlightKey={selected?.code ?? null}
          title={`Pertumbuhan ekonomi ${period} dan perubahan kemiskinan ${window} per provinsi`}
          description={`Grafik sebar ${points.length} provinsi. Sumbu mendatar: laju pertumbuhan PDRB ${period} dalam persen. Sumbu tegak: perubahan persentase penduduk miskin ${window} dalam poin persen; di bawah garis nol berarti kemiskinan turun.`}
        />
      }
      table={
        <DataTable
          caption={`Pertumbuhan ekonomi ${period} dan perubahan kemiskinan ${window} per provinsi`}
          columns={[
            { key: "region", label: "Wilayah" },
            { key: "growth", label: `Pertumbuhan ${period}`, numeric: true },
            { key: "start", label: `Miskin Maret ${period}`, numeric: true },
            { key: "end", label: `Miskin Maret ${next}`, numeric: true },
            { key: "change", label: "Perubahan", numeric: true },
          ]}
          rows={rows.map((row) => ({
            key: row.region,
            cells: {
              region: regionName(row.region),
              growth: percent(row.values.growth),
              start: percent(row.values.poverty_start),
              end: percent(row.values.poverty_end),
              change: row.values.poverty_change == null ? null : formatPoints(row.values.poverty_change),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={`${period} (pertumbuhan); ${window} (kemiskinan)`}
      unit="persen (pertumbuhan, penduduk miskin); poin persen (perubahan)"
      notes={relation.notes}
      csv={relationCsv(rows, {
        values: {
          growth: "pertumbuhan_pdrb_persen",
          poverty_start: "penduduk_miskin_maret_awal_persen",
          poverty_end: "penduduk_miskin_maret_akhir_persen",
          poverty_change: "perubahan_kemiskinan_poin",
        },
      })}
    />
  );
}
