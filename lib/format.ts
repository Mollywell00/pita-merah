// Indonesian number, currency, period, and date formatters (PERATURAN-PROYEK.md § 9).
// Every function returns EMPTY_VALUE for null. Missing data is never shown as 0.

import type { Unit } from "@/etl/lib/types.ts";

const LOCALE = "id-ID";
const TIME_ZONE = "Asia/Jakarta";

export const EMPTY_VALUE = "—";
export const EMPTY_VALUE_LABEL = "Data tidak tersedia";

// Short scale used by BPS and Indonesian media: ribu, juta, miliar, triliun.
const COMPACT_STEPS = [
  { min: 1e12, divisor: 1e12, suffix: "T" },
  { min: 1e9, divisor: 1e9, suffix: "M" },
  { min: 1e6, divisor: 1e6, suffix: "jt" },
  { min: 1e3, divisor: 1e3, suffix: "rb" },
] as const;
const COMPACT_DECIMALS = 1;

const numberFormats = new Map<string, Intl.NumberFormat>();

function numberFormat(minDecimals: number, maxDecimals: number): Intl.NumberFormat {
  const key = `${minDecimals}-${maxDecimals}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(LOCALE, {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: maxDecimals,
      signDisplay: "negative", // avoids "-0" after rounding
    });
    numberFormats.set(key, format);
  }
  return format;
}

/** 1234567.8 -> "1.234.568"; with decimals 1 -> "1.234.567,8". */
export function formatNumber(value: number | null, decimals = 0): string {
  if (value === null) return EMPTY_VALUE;
  return numberFormat(decimals, decimals).format(value);
}

/** 4.7 -> "4,7%". The value is already in percent (BPS style), not a fraction. */
export function formatPercent(value: number | null, decimals = 1): string {
  if (value === null) return EMPTY_VALUE;
  return `${formatNumber(value, decimals)}%`;
}

/** 3200000 -> "3,2 jt"; 950 -> "950". Trailing ",0" is dropped. */
export function formatCompact(value: number | null): string {
  if (value === null) return EMPTY_VALUE;
  const size = Math.abs(value);
  const step = COMPACT_STEPS.find((item) => size >= item.min);
  if (!step) return numberFormat(0, COMPACT_DECIMALS).format(value);
  return `${numberFormat(0, COMPACT_DECIMALS).format(value / step.divisor)} ${step.suffix}`;
}

function withRupiah(value: number, text: string): string {
  return value < 0 ? `-Rp${text.replace(/^-/, "")}` : `Rp${text}`;
}

/** 3200000 -> "Rp3.200.000". */
export function formatRupiah(value: number | null): string {
  if (value === null) return EMPTY_VALUE;
  return withRupiah(value, formatNumber(value));
}

/** 3200000 -> "Rp3,2 jt". */
export function formatRupiahCompact(value: number | null): string {
  if (value === null) return EMPTY_VALUE;
  return withRupiah(value, formatCompact(value));
}

export type FormatValueOptions = { decimals?: number; compact?: boolean };

/** Formats a value with the display convention of its unit. */
export function formatValue(value: number | null, unit: Unit, options: FormatValueOptions = {}): string {
  if (value === null) return EMPTY_VALUE;
  const { decimals = 0, compact = false } = options;
  switch (unit) {
    case "percent":
      return formatPercent(value, decimals);
    case "rupiah":
      return compact ? formatRupiahCompact(value) : formatRupiah(value);
    case "rupiah_per_kg":
      return `${formatRupiah(value)}/kg`;
    case "person":
    case "ton":
    case "trip":
      return compact ? formatCompact(value) : formatNumber(value);
    case "index":
    case "ratio":
    case "year":
      return formatNumber(value, decimals);
  }
}

/** Unit of a plotted measure: an indicator unit, or a change in percentage points (R11). */
export type MeasureUnit = Unit | "percentage_point";

/** "+0,44 poin" / "-1,20 poin" / "0,00 poin". The sign is always shown for a change. */
export function formatPoints(value: number | null, decimals = 2): string {
  if (value === null) return EMPTY_VALUE;
  const text = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: "exceptZero",
  }).format(value);
  return `${text} poin`;
}

/** formatValue for chart measures, including percentage points. */
export function formatMeasure(
  value: number | null,
  unit: MeasureUnit,
  options: FormatValueOptions = {},
): string {
  if (unit === "percentage_point") return formatPoints(value, options.decimals ?? 2);
  return formatValue(value, unit, options);
}

/** Unit names for table headers, axis titles, and screen readers. */
export const UNIT_LABELS: Record<Unit, string> = {
  percent: "persen",
  person: "jiwa",
  rupiah: "rupiah",
  rupiah_per_kg: "rupiah per kg",
  index: "indeks",
  ratio: "rasio",
  year: "tahun",
  ton: "ton",
  trip: "perjalanan",
};

const ROMAN_SEMESTER = { "1": "I", "2": "II" } as const;

type PeriodStyle = "short" | "long";

const monthFormats: Record<PeriodStyle, Intl.DateTimeFormat> = {
  short: new Intl.DateTimeFormat(LOCALE, { month: "short", year: "numeric", timeZone: "UTC" }),
  long: new Intl.DateTimeFormat(LOCALE, { month: "long", year: "numeric", timeZone: "UTC" }),
};

/**
 * Turns an internal period into display text.
 * "2025" -> "2025", "2025-08" -> "Agu 2025" (long: "Agustus 2025"),
 * "2025-Q3" -> "Q3 2025", "2025-S1" -> "Semester I 2025".
 */
export function formatPeriod(period: string, style: PeriodStyle = "short"): string {
  if (/^\d{4}$/.test(period)) return period;

  const month = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (month) {
    const date = new Date(Date.UTC(Number(month[1]), Number(month[2]) - 1, 1));
    return monthFormats[style].format(date);
  }

  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  if (quarter) return `Q${quarter[2]} ${quarter[1]}`;

  const semester = /^(\d{4})-S([12])$/.exec(period);
  if (semester) return `Semester ${ROMAN_SEMESTER[semester[2] as "1" | "2"]} ${semester[1]}`;

  throw new Error(`Unknown period format "${period}"`);
}

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
});

/** ISO timestamp -> "10 Des 2026" (Jakarta time). */
export function formatDate(iso: string | null): string {
  if (iso === null) return EMPTY_VALUE;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid date "${iso}"`);
  return dateFormat.format(date);
}
