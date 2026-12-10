// Answer sentences, generated from the data (PERATURAN-PROYEK.md § 10 rule 2).
// They describe values and never claim a cause (§ 5.6): no "menyebabkan", no "karena".

import { findRegion } from "@/etl/config/regions";
import { formatNumber, formatPercent, formatPeriod, formatRupiah, formatRupiahCompact } from "./format";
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

// --- Tahap 2c: daya beli ------------------------------------------------------------------------

const CHANGE_DECIMALS = 1;
const FLAT_CHANGE = 0.05; // percent; smaller changes count as "relatif tetap"

/** Percent change from a to b. null when a is not positive. */
export function percentChange(a: number, b: number): number | null {
  return a > 0 ? (b / a - 1) * 100 : null;
}

/** "naik 8,1%" / "turun 1,2%" / "relatif tetap". */
function changePhrase(change: number): string {
  if (Math.abs(change) < FLAT_CHANGE) return "relatif tetap";
  return `${change > 0 ? "naik" : "turun"} ${formatPercent(Math.abs(change), CHANGE_DECIMALS)}`;
}

type WagePoint = { period: string; wage: number; cpi: number; realWage: number };

/** R4: nominal wage, CPI, and real wage between two wage rounds of one region. */
export function answerR04(input: {
  regionName: string;
  start: WagePoint | null;
  end: WagePoint | null;
}): string {
  const { regionName, start, end } = input;
  if (!start || !end || start.period === end.period) {
    return `Data upah dan harga ${regionName} belum cukup untuk dibandingkan.`;
  }
  const nominal = percentChange(start.wage, end.wage);
  const prices = percentChange(start.cpi, end.cpi);
  const real = percentChange(start.realWage, end.realWage);
  if (nominal === null || prices === null || real === null) {
    return `Data upah dan harga ${regionName} belum cukup untuk dibandingkan.`;
  }
  const window = `dari ${formatPeriod(start.period, "long")} ke ${formatPeriod(end.period, "long")}`;
  const verdict =
    Math.abs(real) < FLAT_CHANGE
      ? "upah dan harga naik hampir sama cepat"
      : real > 0
        ? "upah naik lebih cepat dari harga"
        : "upah tertinggal dari harga";
  return (
    `Di ${regionName}, upah nominal buruh ${changePhrase(nominal)} ${window}. ` +
    `Pada periode yang sama, harga (IHK) ${changePhrase(prices)}. ` +
    `Upah riil ${changePhrase(real)}: ${verdict}.`
  );
}

type ShareValue = { name: string; share: number };

/** R5: food share of the poverty line, the range across provinces, and the 12-month food inflation. */
export function answerR05(input: {
  period: string;
  national: { share: number; total: number } | null;
  provinces: readonly ShareValue[];
  selected: { name: string; share: number | null } | null;
  inflation: { regionName: string; value: number } | null;
}): string {
  const when = formatPeriod(input.period, "long");
  if (!input.national) return `Data garis kemiskinan nasional untuk ${when} tidak tersedia.`;
  const parts = [
    `Pada ${when}, makanan mencakup ${formatPercent(input.national.share, 2)} dari garis kemiskinan nasional ` +
      `(${formatRupiah(input.national.total)} per kapita per bulan).`,
  ];
  if (input.provinces.length >= 2) {
    const sorted = [...input.provinces].sort((a, b) => b.share - a.share);
    const highest = sorted[0];
    const lowest = sorted.at(-1)!;
    parts.push(
      `Porsi tertinggi ada di ${highest.name} (${formatPercent(highest.share, 2)}), ` +
        `terendah di ${lowest.name} (${formatPercent(lowest.share, 2)}).`,
    );
  }
  if (input.selected) {
    parts.push(
      input.selected.share !== null
        ? `${input.selected.name}: ${formatPercent(input.selected.share, 2)}.`
        : `Data ${input.selected.name} untuk ${when} tidak tersedia.`,
    );
  }
  if (input.inflation) {
    parts.push(
      `Dalam 12 bulan sampai ${when}, harga kelompok makanan, minuman, dan tembakau di ` +
        `${input.inflation.regionName} ${changePhrase(input.inflation.value)}.`,
    );
  }
  return parts.join(" ");
}

type IndexPoint = { period: string; rice: number; food: number };

/** Month-to-month percent changes of two index series over consecutive months. */
export function monthlyChangePairs(points: readonly IndexPoint[]): { x: number; y: number }[] {
  const pairs: { x: number; y: number }[] = [];
  for (let index = 1; index < points.length; index++) {
    const before = points[index - 1];
    const now = points[index];
    const rice = percentChange(before.rice, now.rice);
    const food = percentChange(before.food, now.food);
    if (rice !== null && food !== null) pairs.push({ x: rice, y: food });
  }
  return pairs;
}

/** R7: change of the national rice price and the food price index, and how their monthly moves relate. */
export function answerR07(input: {
  regionName: string;
  national: boolean;
  points: readonly IndexPoint[];
}): string {
  const { regionName, national, points } = input;
  const start = points[0];
  const end = points.at(-1);
  if (!start || !end || start === end) {
    return `Data harga beras dan harga pangan ${regionName} belum cukup untuk dibandingkan.`;
  }
  const window = `Dari ${formatPeriod(start.period, "long")} ke ${formatPeriod(end.period, "long")}`;
  const rice = percentChange(start.rice, end.rice)!;
  const food = percentChange(start.food, end.food)!;
  const parts = [
    `${window}, harga beras medium di penggilingan (nasional) ${changePhrase(rice)}. ` +
      `Indeks harga pangan ${regionName} ${changePhrase(food)}.`,
  ];
  const pairs = monthlyChangePairs(points);
  const r = pearson(pairs);
  if (r !== null) {
    const strength = correlationStrength(r);
    const detail = `(koefisien korelasi ${formatCoefficient(r, 2)}, ${pairs.length} bulan)`;
    parts.push(
      strength === "none"
        ? `Perubahan bulanan keduanya hampir tidak berhubungan ${detail}.`
        : `Perubahan bulanan keduanya cenderung ${r > 0 ? "searah" : "berlawanan arah"}, ` +
            `hubungannya ${STRENGTH_LABELS[strength]} ${detail}.`,
    );
  }
  if (!national) parts.push("Harga beras hanya tersedia untuk tingkat nasional.");
  return parts.join(" ");
}

// --- Tahap 2d: ekonomi daerah --------------------------------------------------------------------

type RankedValue = { code: string; name: string; value: number };

/** 1-based rank of a code in a list sorted from the highest value, or null. */
export function rankOf(values: readonly RankedValue[], code: string): number | null {
  const sorted = [...values].sort((a, b) => b.value - a.value);
  const index = sorted.findIndex((item) => item.code === code);
  return index < 0 ? null : index + 1;
}

type RankingInput = {
  year: string;
  provinces: readonly RankedValue[];
  national: number | null;
  /** Selected province code, or null for national. */
  selected: string | null;
  selectedName: string;
};

function selectedSentence(input: RankingInput, format: (value: number) => string): string | null {
  if (!input.selected) return null;
  const item = input.provinces.find((province) => province.code === input.selected);
  if (!item) return `Data ${input.selectedName} untuk ${input.year} tidak tersedia.`;
  return `${item.name}: ${format(item.value)}, peringkat ${rankOf(input.provinces, item.code)} dari ${input.provinces.length} provinsi.`;
}

/** R8: highest and lowest rice production per person, the national value, and the selected province. */
export function answerR08(input: RankingInput): string {
  const kg = (value: number) => `${formatNumber(value, 1)} kg per orang`;
  if (input.provinces.length < 2) return `Data produksi padi per penduduk ${input.year} belum lengkap.`;
  const sorted = [...input.provinces].sort((a, b) => b.value - a.value);
  const parts = [
    `Pada ${input.year}, ${sorted[0].name} menghasilkan padi terbanyak per penduduk: ${kg(sorted[0].value)}. ` +
      `Terendah ${sorted.at(-1)!.name}: ${kg(sorted.at(-1)!.value)}.`,
  ];
  if (input.national !== null) parts.push(`Angka nasional: ${kg(input.national)}.`);
  const selected = selectedSentence(input, kg);
  if (selected) parts.push(selected);
  return parts.join(" ");
}

/** R10: the gap between the highest and the lowest GRDP per capita, and the selected province. */
export function answerR10(input: RankingInput): string {
  if (input.provinces.length < 2) return `Data PDRB per kapita ${input.year} belum lengkap.`;
  const sorted = [...input.provinces].sort((a, b) => b.value - a.value);
  const highest = sorted[0];
  const lowest = sorted.at(-1)!;
  const parts = [
    `Pada ${input.year}, PDRB per kapita tertinggi ada di ${highest.name} (${formatRupiahCompact(highest.value)}), ` +
      `sekitar ${formatNumber(highest.value / lowest.value, 1)} kali provinsi terendah, ${lowest.name} ` +
      `(${formatRupiahCompact(lowest.value)}).`,
  ];
  if (input.national !== null) parts.push(`Angka nasional: ${formatRupiahCompact(input.national)}.`);
  const selected = selectedSentence(input, (value) => {
    const share = input.national
      ? ` (${formatPercent((value / input.national) * 100, 0)} dari angka nasional)`
      : "";
    return `${formatRupiahCompact(value)}${share}`;
  });
  if (selected) parts.push(selected);
  return parts.join(" ");
}
