// Answer sentences, generated from the data (PERATURAN-PROYEK.md § 10 rule 2).
// They describe values and never claim a cause (§ 5.6): no "menyebabkan", no "karena".

import { findRegion } from "@/etl/config/regions";
import { formatNumber, formatPercent, formatPeriod, formatRupiahCompact } from "./format";
import { EDUCATION_PHRASES } from "./labels";

type EducationValue = { education: string; value: number | null };

function phrase(education: string): string {
  return EDUCATION_PHRASES[education] ?? education;
}

function known(items: readonly EducationValue[]): { education: string; value: number }[] {
  return items.filter((item): item is { education: string; value: number } => item.value !== null);
}

/** R2: highest and lowest unemployment rate by education. */
export function answerR02(rates: readonly EducationValue[], period: string): string {
  const values = known(rates);
  const when = formatPeriod(period, "long");
  if (values.length < 2) return `Data tingkat pengangguran per pendidikan untuk ${when} belum lengkap.`;
  const sorted = [...values].sort((a, b) => b.value - a.value);
  const highest = sorted[0];
  const lowest = sorted.at(-1)!;
  return (
    `Pada ${when}, tingkat pengangguran terbuka tertinggi ada pada lulusan ${phrase(highest.education)}: ` +
    `${formatPercent(highest.value, 2)}. Terendah pada lulusan ${phrase(lowest.education)}: ${formatPercent(lowest.value, 2)}.`
  );
}

/** R12: university wage compared with primary school wage. */
export function answerR12(wages: readonly EducationValue[], period: string): string {
  const when = formatPeriod(period, "long");
  const valueOf = (education: string) => wages.find((item) => item.education === education)?.value ?? null;
  const university = valueOf("university");
  const primary = valueOf("primary");
  if (university === null || primary === null || primary <= 0) {
    return `Data upah per jenjang pendidikan untuk ${when} belum lengkap.`;
  }
  return (
    `Pada ${when}, buruh lulusan universitas menerima rata-rata ${formatRupiahCompact(university)} per bulan, ` +
    `sekitar ${formatNumber(university / primary, 1)} kali upah lulusan SD.`
  );
}

type R13Input = {
  dependencyYear: string;
  nationalDependency: number | null;
  /** Selected province, or null for national. */
  region: string | null;
  regionDependency: number | null;
  lfprPeriod: string | null;
  nationalLfpr: number | null;
};

/** R13: dependency ratio in plain words, plus the labor force participation rate. */
export function answerR13(input: R13Input): string {
  if (input.nationalDependency === null) {
    return `Data rasio ketergantungan untuk ${input.dependencyYear} tidak tersedia.`;
  }
  const parts = [
    `Pada ${input.dependencyYear}, setiap 100 penduduk usia produktif (15–64 tahun) menanggung sekitar ` +
      `${formatNumber(input.nationalDependency)} penduduk usia anak dan lanjut usia.`,
  ];
  const province = input.region ? findRegion(input.region) : undefined;
  if (province && input.regionDependency !== null) {
    parts.push(`Di ${province.name}, angkanya ${formatNumber(input.regionDependency, 2)}.`);
  }
  if (input.lfprPeriod && input.nationalLfpr !== null) {
    parts.push(
      `Tingkat partisipasi angkatan kerja nasional ${formatPeriod(input.lfprPeriod, "long")}: ${formatPercent(input.nationalLfpr)}.`,
    );
  }
  return parts.join(" ");
}
