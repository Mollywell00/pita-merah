// R2 Pendidikan dan Pengangguran: unemployment rate by education level, national.

import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { answerR02 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatNumber, formatPercent, formatPeriod } from "@/lib/format";
import { byEducationOrder, educationLabel } from "@/lib/labels";
import { periodsWithData, resolvePeriod } from "@/lib/periods";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { RelationNoticeCard, sourcesOf } from "./shared";

const RATE_DECIMALS = 2;

export function R02Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r02");
  const periods = periodsWithData(relation.rows, "rate");
  const period = resolvePeriod(periods, filters.year);
  if (!period) {
    return (
      <RelationNoticeCard
        id="r02"
        national
        className={className}
        message={`Data untuk ${filters.year} tidak tersedia. Pilih tahun ${periods[0]}–${periods.at(-1)}.`}
      />
    );
  }

  const rows = relation.rows
    .filter((row) => row.period === period && row.breakdown?.education)
    .sort((a, b) => byEducationOrder(a.breakdown!.education, b.breakdown!.education));
  const items = rows.map((row) => ({
    key: row.breakdown!.education,
    label: educationLabel(row.breakdown!.education),
    rate: row.values.rate ?? null,
    unemployed: row.values.unemployed ?? null,
  }));
  const periodLabel = formatPeriod(period, "long");

  return (
    <RelationCard
      id="r02"
      className={className}
      question={relation.question}
      answer={answerR02(
        items.map((item) => ({ education: item.key, value: item.rate })),
        period,
      )}
      national
      chart={
        <HorizontalBarChart
          data={items.map((item) => ({ key: item.key, label: item.label, value: item.rate }))}
          title={relation.question}
          description={`Grafik batang tingkat pengangguran terbuka per jenjang pendidikan, ${periodLabel}, dalam persen.`}
          unit="percent"
          decimals={RATE_DECIMALS}
        />
      }
      table={
        <DataTable
          caption={`Tingkat pengangguran terbuka dan jumlah penganggur menurut pendidikan, ${periodLabel}`}
          columns={[
            { key: "education", label: "Pendidikan" },
            { key: "rate", label: "TPT", numeric: true },
            { key: "unemployed", label: "Penganggur (Agustus)", numeric: true },
          ]}
          rows={items.map((item) => ({
            key: item.key,
            cells: {
              education: item.label,
              rate: item.rate === null ? null : formatPercent(item.rate, RATE_DECIMALS),
              unemployed: item.unemployed === null ? null : `${formatNumber(item.unemployed)} jiwa`,
            },
          }))}
        />
      }
      sources={sourcesOf(relation)}
      period={periodLabel}
      unit="persen (TPT); jiwa (jumlah penganggur)"
      notes={relation.notes}
      csv={relationCsv(rows, {
        breakdowns: { education: { header: "pendidikan", label: educationLabel } },
        values: { rate: "tpt_persen", unemployed: "penganggur_agustus_jiwa" },
      })}
    />
  );
}
