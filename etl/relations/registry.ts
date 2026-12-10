// Relation registry (R1–R13). Theme and inputs come from docs/ALUR-KERJA.md § 5 and docs/RISET-API.md § 3.
// Tahap 2 adds title, question, and build() per relation. Only relations with build() are written.

import type { IndicatorFile, JoinedRow, RelationId, ThemeSlug } from "../lib/types.ts";

export type RelationInputs = Record<string, IndicatorFile>;
export type RelationBuild = (inputs: RelationInputs) => { rows: JoinedRow[]; notes: string[] };

type RelationBase = {
  id: RelationId;
  theme: ThemeSlug;
  scope: "province" | "national";
  indicators: readonly string[]; // indicator ids read from data/processed/indicators/
};

export type RelationDefinition =
  | (RelationBase & { build?: undefined })
  | (RelationBase & { title: string; question: string; build: RelationBuild });

export const RELATIONS: readonly RelationDefinition[] = [
  {
    id: "r01",
    theme: "kesejahteraan",
    scope: "province",
    indicators: ["mean_years_schooling", "poverty_rate"],
  },
  {
    id: "r02",
    theme: "pasar-kerja",
    scope: "national",
    indicators: ["unemployment_rate_by_education", "unemployed_by_education"],
  },
  { id: "r03", theme: "kesejahteraan", scope: "province", indicators: ["poverty_rate", "unemployment_rate"] },
  { id: "r04", theme: "daya-beli", scope: "province", indicators: ["avg_wage", "cpi", "inflation_yoy"] },
  {
    id: "r05",
    theme: "daya-beli",
    scope: "province",
    indicators: ["poverty_line_food", "poverty_line_nonfood", "food_inflation_mtm"],
  },
  {
    id: "r06",
    theme: "kesejahteraan",
    scope: "province",
    indicators: ["farmer_terms_of_trade", "poverty_rate"],
  },
  // rice_price_mill is national only; confirm the scope of R7 in Tahap 2 (RISET-API.md § 4 E lists R2, R12, R13).
  { id: "r07", theme: "daya-beli", scope: "province", indicators: ["rice_price_mill", "food_inflation_mtm"] },
  {
    id: "r08",
    theme: "ekonomi-daerah",
    scope: "province",
    indicators: ["rice_production_annual", "rice_production_monthly", "grdp", "population"],
  },
  {
    id: "r09",
    theme: "ekonomi-daerah",
    scope: "province",
    indicators: ["hotel_occupancy", "domestic_trips", "grdp"],
  },
  {
    id: "r10",
    theme: "ekonomi-daerah",
    scope: "province",
    indicators: ["grdp", "grdp_per_capita", "population"],
  },
  { id: "r11", theme: "kesejahteraan", scope: "province", indicators: ["grdp_growth", "poverty_rate"] },
  { id: "r12", theme: "pasar-kerja", scope: "national", indicators: ["avg_wage_by_education"] },
  {
    id: "r13",
    theme: "pasar-kerja",
    scope: "national",
    indicators: ["population_by_age", "dependency_ratio", "labor_force_participation"],
  },
];
