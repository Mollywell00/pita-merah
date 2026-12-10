// Demo data for the relation card: average wage by education (BPS var 575), latest period.
// The real R12 card is built in Tahap 2 from data/processed/relations/r12.json.

import type { BarDatum } from "@/components/charts/horizontal-bar-chart";
import type { TableRow } from "@/components/relation/data-table";
import type { CsvData } from "@/lib/csv";
import type { IndicatorData } from "@/lib/data-schema";
import { formatNumber, formatPeriod, formatRupiah, formatRupiahCompact } from "@/lib/format";
import { EDUCATION_LABELS, byEducationOrder } from "@/lib/labels";

export type WageDemo = {
  period: string;
  periodLabel: string;
  bars: BarDatum[];
  tableRows: TableRow[];
  csv: CsvData;
  answer: string;
};

export function buildWageDemo(indicator: IndicatorData): WageDemo {
  const period = indicator.latestPeriod;
  if (!period) throw new Error(`${indicator.id} has no data`);

  const rows = indicator.observations
    .filter(
      (row) => row.period === period && row.breakdown?.education && row.breakdown.education !== "average",
    )
    .sort((a, b) => byEducationOrder(a.breakdown!.education, b.breakdown!.education));

  const bars = rows.map((row) => {
    const key = row.breakdown!.education;
    return { key, label: EDUCATION_LABELS[key] ?? key, value: row.value };
  });
  const periodLabel = formatPeriod(period, "long");
  const valueOf = (key: string) => bars.find((bar) => bar.key === key)?.value ?? null;
  const university = valueOf("university");
  const primary = valueOf("primary");

  // Generated from the data. Describes, never claims a cause (PERATURAN-PROYEK.md § 5.6).
  const answer =
    university !== null && primary !== null && primary > 0
      ? `Pada ${periodLabel}, buruh lulusan universitas menerima rata-rata ${formatRupiahCompact(university)} per bulan, ` +
        `sekitar ${formatNumber(university / primary, 1)} kali upah lulusan SD.`
      : `Data upah per jenjang pendidikan untuk ${periodLabel} belum lengkap.`;

  return {
    period,
    periodLabel,
    bars,
    tableRows: bars.map((bar) => ({
      key: bar.key,
      cells: { education: bar.label, wage: bar.value === null ? null : formatRupiah(bar.value) },
    })),
    csv: {
      header: ["pendidikan", "periode", "upah_rupiah_per_bulan"],
      rows: bars.map((bar) => [bar.label, period, bar.value]),
    },
    answer,
  };
}
