// Answer sentences, generated from the data (PERATURAN-PROYEK.md § 10 rule 2).
// They describe values and never claim a cause (§ 5.6): no "menyebabkan", no "karena".

import { findRegion } from "@/etl/config/regions";
import { formatNumber, formatPercent, formatPeriod, formatRupiahCompact } from "./format";
import { EDUCATION_PHRASES } from "./labels";
import { STRENGTH_LABELS, correlationStrength, pearson } from "./stats";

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

// --- Tahap 2b: kesejahteraan -------------------------------------------------------------------

type ScatterAnswerInput = {
  /** "2025", or a longer label such as "2024 (kemiskinan Maret 2024 → Maret 2025)". */
  when: string;
  pairs: readonly { x: number; y: number }[];
  /** Sentence when r < 0 and when r > 0, after "Pada {when}, ". */
  negative: string;
  positive: string;
  /** Sentence when there is (almost) no relation. */
  none: string;
};

/** Direction + strength of a province scatter, in "cenderung" words (§ 5.6). */
export function answerCorrelation({ when, pairs, negative, positive, none }: ScatterAnswerInput): string {
  const r = pearson(pairs);
  if (r === null) return `Data ${when} belum cukup untuk melihat pola antar provinsi.`;
  const strength = correlationStrength(r);
  const detail = `(koefisien korelasi ${formatCoefficient(r, 2)}, ${pairs.length} provinsi)`;
  if (strength === "none") return `Pada ${when}, ${none} ${detail}.`;
  return `Pada ${when}, ${r < 0 ? negative : positive}. Hubungannya ${STRENGTH_LABELS[strength]} ${detail}.`;
}

function formatCoefficient(value: number, decimals: number): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

type TrendInput = {
  label: string;
  start: { period: string; value: number } | null;
  end: { period: string; value: number } | null;
};

type Direction = "up" | "down" | "flat";

const FLAT_THRESHOLD = 0.05; // percentage points; smaller changes count as "tetap"

function direction(start: number, end: number): Direction {
  if (Math.abs(end - start) < FLAT_THRESHOLD) return "flat";
  return end > start ? "up" : "down";
}

const DIRECTION_VERBS: Record<Direction, string> = { up: "naik", down: "turun", flat: "relatif tetap" };

function trendSentence({ label, start, end }: TrendInput): string {
  const verb = DIRECTION_VERBS[direction(start!.value, end!.value)];
  return (
    `${label} ${verb} dari ${formatPercent(start!.value, 2)} (${formatPeriod(start!.period, "long")}) ` +
    `menjadi ${formatPercent(end!.value, 2)} (${formatPeriod(end!.period, "long")}).`
  );
}

/** R3: direction of poverty and unemployment between the first and the last comparable round. */
export function answerR03(input: {
  regionName: string;
  poverty: TrendInput;
  unemployment: TrendInput;
}): string {
  const { regionName, poverty, unemployment } = input;
  if (!poverty.start || !poverty.end || !unemployment.start || !unemployment.end) {
    return `Data kemiskinan dan pengangguran ${regionName} belum cukup untuk dibandingkan.`;
  }
  const a = direction(poverty.start.value, poverty.end.value);
  const b = direction(unemployment.start.value, unemployment.end.value);
  const together =
    a === b
      ? "Keduanya bergerak searah pada periode ini."
      : a === "flat" || b === "flat"
        ? "Salah satunya hampir tidak berubah, jadi arahnya tidak dapat dibandingkan."
        : "Keduanya bergerak berlawanan arah pada periode ini.";
  return `Di ${regionName}, ${lowerFirst(trendSentence(poverty))} ${trendSentence(unemployment)} ${together}`;
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
