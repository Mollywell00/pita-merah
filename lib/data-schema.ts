// Zod schemas for the processed JSON files in data/processed/.
// The website validates every file it reads: a broken file fails loudly at build time.

import { z } from "zod";

export const UnitSchema = z.enum([
  "percent",
  "person",
  "rupiah",
  "rupiah_per_kg",
  "index",
  "ratio",
  "year",
  "ton",
  "trip",
]);

export const SourceSchema = z.object({
  name: z.literal("BPS"),
  bpsVar: z.number().nullable(),
  derivedFrom: z.array(z.string()).optional(),
});

const PeriodSchema = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]|Q[1-4]|S[12]))?$/);
const RegionCodeSchema = z.string().regex(/^\d{4}$/);

const IndicatorHeaderSchema = z.object({
  id: z.string(),
  title: z.string(),
  unit: UnitSchema,
  source: SourceSchema,
  fetchedAt: z.iso.datetime(),
  releasedAt: z.iso.date().nullable(),
  latestPeriod: PeriodSchema.nullable(),
});

export const MetaSchema = z.object({
  generatedAt: z.iso.datetime(),
  indicators: z.array(IndicatorHeaderSchema.extend({ observationCount: z.number().int().nonnegative() })),
});

export type Meta = z.infer<typeof MetaSchema>;

export const ObservationSchema = z.object({
  region: RegionCodeSchema,
  period: PeriodSchema,
  periodType: z.enum(["year", "month"]),
  breakdown: z.record(z.string(), z.string()).optional(),
  value: z.number().nullable(), // null = no data, never 0
});

export const IndicatorFileSchema = IndicatorHeaderSchema.extend({
  decimals: z.number().int().nonnegative(),
  observations: z.array(ObservationSchema),
});

export type IndicatorData = z.infer<typeof IndicatorFileSchema>;

export const RELATION_IDS = [
  "r01",
  "r02",
  "r03",
  "r04",
  "r05",
  "r06",
  "r07",
  "r08",
  "r09",
  "r10",
  "r11",
  "r12",
  "r13",
] as const;

export const RelationFileSchema = z.object({
  id: z.enum(RELATION_IDS),
  theme: z.enum(["pasar-kerja", "kesejahteraan", "daya-beli", "ekonomi-daerah"]),
  title: z.string(),
  question: z.string().endsWith("?"),
  scope: z.enum(["province", "national"]),
  generatedAt: z.iso.datetime(),
  latestPeriod: PeriodSchema.nullable(),
  indicators: z.array(IndicatorHeaderSchema.extend({ decimals: z.number().int().nonnegative() })),
  notes: z.array(z.string()),
  rows: z.array(
    z.object({
      region: RegionCodeSchema,
      period: PeriodSchema,
      breakdown: z.record(z.string(), z.string()).optional(),
      values: z.record(z.string(), z.number().nullable()),
    }),
  ),
});

export type RelationData = z.infer<typeof RelationFileSchema>;

export const FIRST_FILTER_YEAR = 2015;

/** Years for the global period filter, newest first: FIRST_FILTER_YEAR … newest year with data. */
export function filterYears(meta: Meta): string[] {
  const latest = meta.indicators
    .map((indicator) => Number(indicator.latestPeriod?.slice(0, 4)))
    .filter((year) => Number.isInteger(year));
  if (latest.length === 0) return [];
  const years: string[] = [];
  for (let year = Math.max(...latest); year >= FIRST_FILTER_YEAR; year -= 1) years.push(String(year));
  return years;
}
