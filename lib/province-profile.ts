// Headline numbers of each relation, for the province pages (Tahap 3: /provinsi/[kode], /bandingkan).
// One or two numbers per relation; the full card on the theme page shows the rest.
// Rank 1 = the highest value. The rank describes position only, never "better" or "worse".

import { NATIONAL_CODE, PROVINCES } from "@/etl/config/regions";
import type { RelationId } from "@/etl/lib/types";
import { rankOf } from "./answers";
import type { RelationData } from "./data-schema";
import { type MeasureUnit, formatPeriod } from "./format";
import { periodsWithData, resolvePeriod } from "./periods";

export type Headline = {
  /** Unique id: relation + value key. */
  id: string;
  relation: RelationId;
  /** Key in the relation rows (rows without a breakdown). */
  key: string;
  label: string;
  unit: MeasureUnit;
  /** Unit text for meta lines and table headers. "{base}" is replaced with the first period of the relation. */
  unitLabel: string;
  decimals: number;
  /**
   * The national value is the sum of the provinces (a count), not a comparable level.
   * It is then named "jumlah" and left out of the strip, where it would sit far outside the provinces.
   */
  nationalIsSum?: boolean;
};

const headline = (
  relation: RelationId,
  key: string,
  rest: Omit<Headline, "id" | "relation" | "key">,
): Headline => ({
  id: `${relation}-${key}`,
  relation,
  key,
  ...rest,
});

export const HEADLINES: readonly Headline[] = [
  headline("r01", "poverty", {
    label: "Penduduk miskin",
    unit: "percent",
    unitLabel: "persen penduduk",
    decimals: 2,
  }),
  headline("r01", "schooling", {
    label: "Rata-rata lama sekolah",
    unit: "year",
    unitLabel: "tahun",
    decimals: 2,
  }),
  headline("r03", "unemployment", {
    label: "Tingkat pengangguran terbuka",
    unit: "percent",
    unitLabel: "persen angkatan kerja",
    decimals: 2,
  }),
  headline("r04", "real_wage", {
    label: "Upah riil (harga 2022)",
    unit: "rupiah",
    unitLabel: "rupiah per bulan, harga 2022",
    decimals: 0,
  }),
  headline("r04", "wage", {
    label: "Upah nominal",
    unit: "rupiah",
    unitLabel: "rupiah per bulan",
    decimals: 0,
  }),
  headline("r05", "food_share", {
    label: "Porsi makanan dalam garis kemiskinan",
    unit: "percent",
    unitLabel: "persen garis kemiskinan",
    decimals: 2,
  }),
  headline("r06", "ntp", {
    label: "Nilai tukar petani",
    unit: "index",
    unitLabel: "indeks 2018 = 100",
    decimals: 2,
  }),
  headline("r06", "rural_poverty", {
    label: "Penduduk miskin perdesaan",
    unit: "percent",
    unitLabel: "persen penduduk perdesaan",
    decimals: 2,
  }),
  headline("r07", "food_index", {
    label: "Indeks harga pangan",
    unit: "index",
    unitLabel: "indeks {base} = 100",
    decimals: 2,
  }),
  headline("r08", "kg_per_capita", {
    label: "Produksi padi per penduduk",
    unit: "ratio",
    unitLabel: "kg gabah kering giling per orang per tahun",
    decimals: 1,
  }),
  headline("r09", "trips", {
    label: "Perjalanan wisatawan nusantara",
    unit: "trip",
    unitLabel: "perjalanan per tahun (provinsi tujuan)",
    decimals: 0,
    nationalIsSum: true,
  }),
  headline("r09", "hotel_occupancy", {
    label: "Tingkat penghunian kamar hotel bintang",
    unit: "percent",
    unitLabel: "persen kamar",
    decimals: 2,
  }),
  headline("r10", "grdp_per_capita", {
    label: "PDRB per kapita",
    unit: "rupiah",
    unitLabel: "rupiah per orang per tahun, harga berlaku",
    decimals: 0,
  }),
  headline("r11", "growth", {
    label: "Pertumbuhan ekonomi",
    unit: "percent",
    unitLabel: "persen per tahun",
    decimals: 2,
  }),
  headline("r11", "poverty_change", {
    label: "Perubahan penduduk miskin (Maret ke Maret tahun berikutnya)",
    unit: "percentage_point",
    unitLabel: "poin persen",
    decimals: 2,
  }),
  headline("r13", "dependency_ratio", {
    label: "Rasio ketergantungan",
    unit: "ratio",
    unitLabel: "per 100 penduduk usia produktif",
    decimals: 2,
  }),
  headline("r13", "lfpr", {
    label: "Tingkat partisipasi angkatan kerja",
    unit: "percent",
    unitLabel: "persen penduduk usia kerja",
    decimals: 2,
  }),
];

/** Relations with national data only: no province headline (RISET-API.md § 4 E). */
export const NATIONAL_ONLY_RELATIONS: readonly RelationId[] = ["r02", "r12"];

export function headlinesOf(relation: RelationId): Headline[] {
  return HEADLINES.filter((item) => item.relation === relation);
}

export type ProvinceValue = { code: string; name: string; value: number };

export type HeadlineMeasure = {
  headline: Headline;
  /** Unit text with the base period filled in. */
  unitLabel: string;
  /** Period shown; null = no province data in the chosen year. */
  period: string | null;
  /** Periods with province data, for the "choose another year" message. */
  periods: string[];
  national: number | null;
  /** Provinces with a value in `period`, in code order. */
  provinces: ProvinceValue[];
};

/**
 * One headline for all provinces: the period (latest with province data in the chosen year,
 * the same rule as the ranking cards), the 38 values, and the national value.
 */
export function measureHeadline(
  relation: RelationData,
  item: Headline,
  year: string | null,
): HeadlineMeasure {
  if (relation.id !== item.relation) throw new Error(`Headline ${item.id} does not belong to ${relation.id}`);
  const rows = relation.rows.filter((row) => !row.breakdown);
  const periods = periodsWithData(
    rows.filter((row) => row.region !== NATIONAL_CODE),
    item.key,
  );
  const firstPeriod = [...new Set(rows.map((row) => row.period))].sort()[0];
  const unitLabel = firstPeriod
    ? item.unitLabel.replace("{base}", formatPeriod(firstPeriod))
    : item.unitLabel;
  const period = resolvePeriod(periods, year);
  if (!period) return { headline: item, unitLabel, period: null, periods, national: null, provinces: [] };

  const byRegion = new Map(
    rows.filter((row) => row.period === period).map((row) => [row.region, row.values]),
  );
  const valueOf = (code: string) => byRegion.get(code)?.[item.key] ?? null;
  return {
    headline: item,
    unitLabel,
    period,
    periods,
    national: valueOf(NATIONAL_CODE),
    provinces: PROVINCES.flatMap((province) => {
      const value = valueOf(province.code);
      return value === null ? [] : [{ code: province.code, name: province.name, value }];
    }),
  };
}

export type ProvinceReading = {
  value: number | null;
  /** 1 = highest; null when the province has no value. */
  rank: number | null;
  /** Number of provinces with a value. */
  count: number;
};

/** Value and rank of one province in a measure. Ties keep code order, like the answer sentences. */
export function readProvince(measure: HeadlineMeasure, code: string): ProvinceReading {
  const value = measure.provinces.find((province) => province.code === code)?.value ?? null;
  return { value, rank: rankOf(measure.provinces, code), count: measure.provinces.length };
}

export type Comparison = "higher" | "lower" | "equal";

/** How A relates to B at the displayed precision. null when either value is missing. */
export function compareValues(a: number | null, b: number | null, decimals: number): Comparison | null {
  if (a === null || b === null) return null;
  const factor = 10 ** decimals;
  const [ra, rb] = [Math.round(a * factor), Math.round(b * factor)];
  return ra === rb ? "equal" : ra > rb ? "higher" : "lower";
}

type Reading = { name: string; value: number | null };

/** "Jawa Barat lebih tinggi daripada Bali." Describes position only, never a cause or a judgement. */
export function compareSentence(a: Reading, b: Reading, decimals: number): string {
  const result = compareValues(a.value, b.value, decimals);
  if (result === null) {
    const missing = [a, b].filter((reading) => reading.value === null).map((reading) => reading.name);
    return `Belum dapat dibandingkan: data ${missing.join(" dan ")} tidak tersedia.`;
  }
  if (result === "equal") return `${a.name} dan ${b.name} sama.`;
  return `${a.name} lebih ${result === "higher" ? "tinggi" : "rendah"} daripada ${b.name}.`;
}
