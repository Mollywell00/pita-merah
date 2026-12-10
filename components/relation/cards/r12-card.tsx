// R12 Pendidikan dan Upah: wage by education level, national.

import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { answerR12 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatPeriod, formatRupiah } from "@/lib/format";
import { byEducationOrder, educationLabel } from "@/lib/labels";
import { periodsWithData, resolvePeriod } from "@/lib/periods";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { RelationNoticeCard, sourcesOf } from "./shared";

export function R12Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r12");
  const periods = periodsWithData(relation.rows, "wage");
  const period = resolvePeriod(periods, filters.year);
  if (!period) {
    return (
      <RelationNoticeCard
        id="r12"
        national
        className={className}
        message={`Data untuk ${filters.year} tidak tersedia. Pilih tahun ${periods[0].slice(0, 4)}–${periods.at(-1)!.slice(0, 4)}.`}
      />
    );
  }

  const rows = relation.rows
    .filter(
      (row) => row.period === period && row.breakdown?.education && row.breakdown.education !== "average",
    )
    .sort((a, b) => byEducationOrder(a.breakdown!.education, b.breakdown!.education));
  const items = rows.map((row) => ({
    key: row.breakdown!.education,
    label: educationLabel(row.breakdown!.education),
    value: row.values.wage ?? null,
  }));
  const periodLabel = formatPeriod(period, "long");

  return (
    <RelationCard
      id="r12"
      className={className}
      question={relation.question}
      answer={answerR12(
        items.map((item) => ({ education: item.key, value: item.value })),
        period,
      )}
      national
      chart={
        <HorizontalBarChart
          data={items}
          title={relation.question}
          description={`Grafik batang rata-rata upah bersih sebulan buruh per jenjang pendidikan, ${periodLabel}, dalam rupiah.`}
          unit="rupiah"
        />
      }
      table={
        <DataTable
          caption={`Rata-rata upah buruh menurut pendidikan, ${periodLabel}`}
          columns={[
            { key: "education", label: "Pendidikan" },
            { key: "wage", label: "Upah per bulan", numeric: true },
          ]}
          rows={items.map((item) => ({
            key: item.key,
            cells: { education: item.label, wage: item.value === null ? null : formatRupiah(item.value) },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={periodLabel}
      unit="rupiah per bulan"
      notes={relation.notes}
      csv={relationCsv(rows, {
        breakdowns: { education: { header: "pendidikan", label: educationLabel } },
        values: { wage: "upah_rupiah_per_bulan" },
      })}
    />
  );
}
