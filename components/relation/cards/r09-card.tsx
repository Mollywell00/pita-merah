// R9 Pariwisata dan Ekonomi Daerah: domestic tourist trips × GRDP (current prices), 38 provinces,
// one year. Bubble area = star hotel occupancy rate. Both axes use a log scale, and the correlation
// is computed on the logarithms (values differ by orders of magnitude between provinces).

import { ScatterPlot } from "@/components/charts/scatter-plot";
import { answerCorrelation } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatNumber, formatPercent, formatRupiah, formatRupiahCompact } from "@/lib/format";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { provinceScatter, regionName, yearRangeMessage } from "./province-scatter";
import { RelationNoticeCard, sourcesOf } from "./shared";

const X = { label: "Perjalanan wisatawan nusantara", unit: "trip", decimals: 0, scale: "log" } as const;
const Y = { label: "PDRB harga berlaku", unit: "rupiah", decimals: 0, scale: "log" } as const;
const SIZE = { label: "TPK hotel bintang", unit: "percent", decimals: 2 } as const;

export function R09Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r09");
  const scatter = provinceScatter(relation, "trips", "grdp", filters);
  if (scatter.period === null) {
    return (
      <RelationNoticeCard
        id="r09"
        className={className}
        message={yearRangeMessage(filters.year, scatter.periods)}
      />
    );
  }
  const { period, tableRows, national, selected } = scatter;
  const hotelOf = (code: string) =>
    tableRows.find((row) => row.region === code)?.values.hotel_occupancy ?? null;
  // Log axes need values > 0; every bubble needs a size.
  const points = scatter.points
    .filter((point) => point.x > 0 && point.y > 0 && hotelOf(point.key) !== null)
    .map((point) => ({ ...point, size: hotelOf(point.key)! }));

  let answer = answerCorrelation({
    when: period,
    pairs: points.map((point) => ({ x: Math.log10(point.x), y: Math.log10(point.y) })),
    negative:
      "provinsi yang lebih banyak dikunjungi wisatawan nusantara cenderung punya ekonomi (PDRB) lebih kecil",
    positive:
      "provinsi yang lebih banyak dikunjungi wisatawan nusantara cenderung punya ekonomi (PDRB) lebih besar",
    none: "jumlah perjalanan wisatawan nusantara dan besar ekonomi provinsi hampir tidak berhubungan",
  });
  const selectedPoint = selected ? points.find((point) => point.key === selected.code) : undefined;
  if (selected && selectedPoint) {
    answer +=
      ` ${selected.name}: ${formatNumber(selectedPoint.x)} perjalanan, PDRB ${formatRupiahCompact(selectedPoint.y)},` +
      ` TPK hotel ${formatPercent(selectedPoint.size, 2)}.`;
  } else if (selected) {
    answer += ` Data ${selected.name} untuk ${period} tidak tersedia.`;
  }

  const rows = [...(national ? [national] : []), ...tableRows];
  return (
    <RelationCard
      id="r09"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <ScatterPlot
          data={points}
          x={X}
          y={Y}
          size={SIZE}
          highlightKey={selected?.code ?? null}
          title={`Perjalanan wisatawan nusantara dan PDRB per provinsi, ${period}`}
          description={`Grafik gelembung ${points.length} provinsi, ${period}. Sumbu mendatar: jumlah perjalanan wisatawan nusantara ke provinsi itu, skala logaritma. Sumbu tegak: PDRB atas dasar harga berlaku, skala logaritma. Ukuran lingkaran: tingkat penghunian kamar hotel bintang.`}
        />
      }
      table={
        <DataTable
          caption={`Perjalanan wisatawan nusantara, PDRB, dan TPK hotel bintang per provinsi, ${period}`}
          columns={[
            { key: "region", label: "Wilayah" },
            { key: "trips", label: "Perjalanan wisnus", numeric: true },
            { key: "grdp", label: "PDRB harga berlaku", numeric: true },
            { key: "hotel", label: "TPK hotel bintang", numeric: true },
          ]}
          rows={rows.map((row) => ({
            key: row.region,
            cells: {
              region: regionName(row.region),
              trips: row.values.trips == null ? null : formatNumber(row.values.trips),
              grdp: row.values.grdp == null ? null : formatRupiah(row.values.grdp),
              hotel: row.values.hotel_occupancy == null ? null : formatPercent(row.values.hotel_occupancy, 2),
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={period}
      unit="perjalanan (wisnus); rupiah (PDRB); persen (TPK hotel)"
      notes={relation.notes}
      csv={relationCsv(rows, {
        values: {
          trips: "perjalanan_wisnus",
          grdp: "pdrb_harga_berlaku_rupiah",
          hotel_occupancy: "tpk_hotel_bintang_persen",
        },
      })}
    />
  );
}
