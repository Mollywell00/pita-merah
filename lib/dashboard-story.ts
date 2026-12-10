// "Dari Sekolah sampai Dapur": the 5 steps of the dashboard story (Tahap 4b).
// Sekolah (R1, R12) → Kerja (R3, R2) → Upah (R4) → Harga (R7) → Dapur (R5).
// Each step shows a few headline numbers for the chosen region and period. Pure functions.
// The steps describe what the data shows side by side; they never claim that one step causes the next.

import { NATIONAL_CODE } from "@/etl/config/regions";
import type { RelationId, ThemeSlug } from "@/etl/lib/types";
import type { RelationData } from "./data-schema";
import type { MeasureUnit } from "./format";
import { byEducationOrder, educationLabel } from "./labels";
import { periodsWithData, resolvePeriod } from "./periods";
import { type Headline, headlinesOf, measureHeadline, readProvince } from "./province-profile";

export type StoryFact = {
  id: string;
  relation: RelationId;
  label: string;
  /** Breakdown group of the value (an education level), or null. */
  group: string | null;
  /** "region" follows the province filter; "national" exists for Indonesia only. */
  scope: "region" | "national";
  unit: MeasureUnit;
  unitLabel: string;
  decimals: number;
  /** null = no data in the chosen year. */
  period: string | null;
  /** Periods with data, for the "choose another year" message. */
  periods: string[];
  value: number | null;
  /** The Indonesia value next to a province value; null on the national view and for national facts. */
  national: number | null;
  /** Indicator ids behind the value, for the source line. */
  indicators: string[];
};

export type StoryStep = {
  id: string;
  title: string;
  question: string;
  facts: StoryFact[];
};

type FactText = { label: string; unitLabel: string; indicators: string[] };

function findHeadline(relation: RelationId, key: string): Headline {
  const item = headlinesOf(relation).find((headline) => headline.key === key);
  if (!item) throw new Error(`No headline ${relation}-${key}`);
  return item;
}

/** A value that follows the province filter, with the Indonesia value next to a province. */
export function regionFact(
  relation: RelationData,
  item: Headline,
  region: string,
  year: string | null,
  text: Pick<FactText, "indicators"> & Partial<FactText>,
): StoryFact {
  const measure = measureHeadline(relation, item, year);
  const isNational = region === NATIONAL_CODE;
  return {
    id: item.id,
    relation: item.relation,
    label: text.label ?? item.label,
    group: null,
    scope: "region",
    unit: item.unit,
    unitLabel: text.unitLabel ?? measure.unitLabel,
    decimals: item.decimals,
    period: measure.period,
    periods: measure.periods,
    value:
      measure.period === null ? null : isNational ? measure.national : readProvince(measure, region).value,
    national: measure.period === null || isNational ? null : measure.national,
    indicators: text.indicators,
  };
}

type ValueSpec = { key: string; unit: MeasureUnit; decimals: number };

function nationalRows(relation: RelationData) {
  return relation.rows.filter((row) => row.region === NATIONAL_CODE);
}

/** A value BPS publishes for Indonesia only (no breakdown). */
export function nationalFact(
  relation: RelationData,
  spec: ValueSpec,
  year: string | null,
  text: FactText,
): StoryFact {
  const rows = nationalRows(relation).filter((row) => !row.breakdown);
  const periods = periodsWithData(rows, spec.key);
  const period = resolvePeriod(periods, year);
  return {
    id: `${relation.id}-${spec.key}`,
    relation: relation.id,
    ...text,
    group: null,
    scope: "national",
    unit: spec.unit,
    decimals: spec.decimals,
    period,
    periods,
    value: rows.find((row) => row.period === period)?.values[spec.key] ?? null,
    national: null,
  };
}

/**
 * The highest and the lowest education group of a national breakdown, in one period.
 * The "average" row is not a group. Ties keep the education order (low to high).
 */
export function educationExtremes(
  relation: RelationData,
  spec: ValueSpec,
  year: string | null,
  text: { high: string; low: string; unitLabel: string; indicators: string[] },
): [StoryFact, StoryFact] {
  const rows = nationalRows(relation).filter(
    (row) => row.breakdown?.education !== undefined && row.breakdown.education !== "average",
  );
  const periods = periodsWithData(rows, spec.key);
  const period = resolvePeriod(periods, year);
  const values = new Map(
    rows
      .filter((row) => row.period === period && row.values[spec.key] != null)
      .map((row) => [row.breakdown!.education, row.values[spec.key]!]),
  );
  const groups = [...values.keys()].sort(byEducationOrder);
  const high = groups.reduce<string | null>(
    (best, code) => (best === null || values.get(code)! > values.get(best)! ? code : best),
    null,
  );
  const low = groups.reduce<string | null>(
    (best, code) => (best === null || values.get(code)! < values.get(best)! ? code : best),
    null,
  );
  const fact = (side: "high" | "low", code: string | null): StoryFact => ({
    id: `${relation.id}-${spec.key}-${side}`,
    relation: relation.id,
    label: text[side],
    group: code === null ? null : educationLabel(code),
    scope: "national",
    unit: spec.unit,
    unitLabel: text.unitLabel,
    decimals: spec.decimals,
    period,
    periods,
    value: code === null ? null : values.get(code)!,
    national: null,
    indicators: text.indicators,
  });
  return [fact("high", high), fact("low", low)];
}

/** The 5 steps for one region ("9999" = Indonesia) and year (null = latest). */
export function buildStory(
  relationOf: (id: RelationId) => RelationData,
  region: string,
  year: string | null,
): StoryStep[] {
  const r01 = relationOf("r01");
  const r02 = relationOf("r02");
  const r03 = relationOf("r03");
  const r04 = relationOf("r04");
  const r05 = relationOf("r05");
  const r07 = relationOf("r07");
  const r12 = relationOf("r12");
  return [
    {
      id: "sekolah",
      title: "Sekolah",
      question: "Berapa lama penduduk bersekolah, dan berapa upah tiap jenjang pendidikan?",
      facts: [
        regionFact(r01, findHeadline("r01", "schooling"), region, year, {
          indicators: ["mean_years_schooling"],
          unitLabel: "tahun, penduduk 15 tahun ke atas",
        }),
        ...educationExtremes(r12, { key: "wage", unit: "rupiah", decimals: 0 }, year, {
          high: "Upah tertinggi menurut pendidikan",
          low: "Upah terendah menurut pendidikan",
          unitLabel: "rupiah per bulan, buruh/karyawan",
          indicators: ["avg_wage_by_education"],
        }),
      ],
    },
    {
      id: "kerja",
      title: "Kerja",
      question:
        "Berapa persen angkatan kerja yang menganggur, dan di jenjang pendidikan mana angkanya paling tinggi?",
      facts: [
        regionFact(r03, findHeadline("r03", "unemployment"), region, year, {
          indicators: ["unemployment_rate"],
        }),
        ...educationExtremes(r02, { key: "rate", unit: "percent", decimals: 2 }, year, {
          high: "Pengangguran tertinggi menurut pendidikan",
          low: "Pengangguran terendah menurut pendidikan",
          unitLabel: "persen angkatan kerja",
          indicators: ["unemployment_rate_by_education"],
        }),
      ],
    },
    {
      id: "upah",
      title: "Upah",
      question: "Berapa upah buruh sebulan, sebelum dan sesudah memperhitungkan kenaikan harga?",
      facts: [
        regionFact(r04, findHeadline("r04", "wage"), region, year, { indicators: ["avg_wage"] }),
        regionFact(r04, findHeadline("r04", "real_wage"), region, year, { indicators: ["avg_wage", "cpi"] }),
      ],
    },
    {
      id: "harga",
      title: "Harga",
      question: "Berapa harga beras, dan seberapa jauh harga pangan berubah?",
      facts: [
        nationalFact(r07, { key: "rice_price", unit: "rupiah_per_kg", decimals: 0 }, year, {
          label: "Harga beras medium di penggilingan",
          unitLabel: "rupiah per kg",
          indicators: ["rice_price_mill"],
        }),
        regionFact(r07, findHeadline("r07", "food_index"), region, year, {
          indicators: ["food_inflation_mtm"],
        }),
      ],
    },
    {
      id: "dapur",
      title: "Dapur",
      question: "Berapa pengeluaran minimum agar tidak tergolong miskin, dan berapa bagiannya untuk makanan?",
      facts: [
        regionFact(
          r05,
          {
            id: "r05-total_line",
            relation: "r05",
            key: "total_line",
            label: "Garis kemiskinan",
            unit: "rupiah",
            unitLabel: "rupiah per orang per bulan",
            decimals: 0,
          },
          region,
          year,
          { indicators: ["poverty_line_food", "poverty_line_nonfood"] },
        ),
        regionFact(r05, findHeadline("r05", "food_share"), region, year, {
          indicators: ["poverty_line_food", "poverty_line_nonfood"],
        }),
      ],
    },
  ];
}

/** The relations behind a step, in order of first use. */
export function stepRelations(step: StoryStep): RelationId[] {
  return [...new Set(step.facts.map((fact) => fact.relation))];
}

/** One headline number per theme for the landing page preview: Indonesia, latest period. */
export function themePreviews(relationOf: (id: RelationId) => RelationData): Record<ThemeSlug, StoryFact> {
  const fact = (relation: RelationId, key: string, indicators: string[]) =>
    regionFact(relationOf(relation), findHeadline(relation, key), NATIONAL_CODE, null, { indicators });
  return {
    "pasar-kerja": fact("r13", "lfpr", ["labor_force_participation"]),
    kesejahteraan: fact("r01", "poverty", ["poverty_rate"]),
    "daya-beli": fact("r04", "real_wage", ["avg_wage", "cpi"]),
    "ekonomi-daerah": fact("r10", "grdp_per_capita", ["grdp_per_capita"]),
  };
}
