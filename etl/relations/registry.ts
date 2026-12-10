// Relation registry (R1–R13). Title, question, theme, and inputs: docs/RELASI.md (approved 2026-12-10).
// Only relations with build() are written to data/processed/relations/.

import type { RelationId, ThemeSlug } from "../lib/types.ts";
import { buildR01 } from "./r01.ts";
import { buildR02 } from "./r02.ts";
import { buildR03 } from "./r03.ts";
import { buildR04 } from "./r04.ts";
import { buildR05 } from "./r05.ts";
import { buildR06 } from "./r06.ts";
import { buildR07 } from "./r07.ts";
import { buildR08 } from "./r08.ts";
import { buildR09 } from "./r09.ts";
import { buildR10 } from "./r10.ts";
import { buildR11 } from "./r11.ts";
import { buildR12 } from "./r12.ts";
import { buildR13 } from "./r13.ts";
import type { RelationBuild } from "./types.ts";

export type { RelationBuild, RelationInputs } from "./types.ts";

export type RelationDefinition = {
  id: RelationId;
  theme: ThemeSlug;
  title: string;
  /** Card title, always a question (PERATURAN-PROYEK.md § 10). */
  question: string;
  scope: "province" | "national";
  indicators: readonly string[]; // indicator ids read from data/processed/indicators/
  build?: RelationBuild;
};

export const RELATIONS: readonly RelationDefinition[] = [
  {
    id: "r01",
    theme: "kesejahteraan",
    title: "Pendidikan dan Kemiskinan",
    question:
      "Apakah provinsi dengan rata-rata lama sekolah lebih tinggi cenderung punya persentase penduduk miskin lebih rendah?",
    scope: "province",
    indicators: ["mean_years_schooling", "poverty_rate"],
    build: buildR01,
  },
  {
    id: "r02",
    theme: "pasar-kerja",
    title: "Pendidikan dan Pengangguran",
    question: "Lulusan jenjang apa yang tingkat penganggurannya paling tinggi?",
    scope: "national",
    indicators: ["unemployment_rate_by_education", "unemployed_by_education"],
    build: buildR02,
  },
  {
    id: "r03",
    theme: "kesejahteraan",
    title: "Kemiskinan dan Pengangguran",
    question: "Apakah kemiskinan dan pengangguran bergerak searah?",
    scope: "province",
    indicators: ["poverty_rate", "unemployment_rate"],
    build: buildR03,
  },
  {
    id: "r04",
    theme: "daya-beli",
    title: "Upah dan Harga",
    question: "Apakah upah naik lebih cepat dari harga?",
    scope: "province",
    indicators: ["avg_wage", "cpi"],
    build: buildR04,
  },
  {
    id: "r05",
    theme: "daya-beli",
    title: "Daya Beli Rumah Tangga",
    question: "Seberapa besar beban harga pangan bagi rumah tangga?",
    scope: "province",
    indicators: ["poverty_line_food", "poverty_line_nonfood", "food_inflation_mtm"],
    build: buildR05,
  },
  {
    id: "r06",
    theme: "kesejahteraan",
    title: "Nilai Tukar Petani dan Kemiskinan Desa",
    question: "Apakah provinsi dengan NTP lebih tinggi cenderung punya kemiskinan desa lebih rendah?",
    scope: "province",
    indicators: ["farmer_terms_of_trade", "poverty_rate"],
    build: buildR06,
  },
  {
    // Scope (owner's decision, Tahap 2c): rice price is national only; the food price index
    // follows the province filter (docs/RELASI.md).
    id: "r07",
    theme: "daya-beli",
    title: "Dampak Harga Pangan",
    question: "Apakah harga beras di penggilingan bergerak seiring harga pangan di pasar?",
    scope: "province",
    indicators: ["rice_price_mill", "food_inflation_mtm"],
    build: buildR07,
  },
  {
    id: "r08",
    theme: "ekonomi-daerah",
    title: "Produksi Padi dan Penduduk",
    question: "Provinsi mana yang menghasilkan padi terbanyak per penduduk?",
    scope: "province",
    indicators: ["rice_production_annual", "rice_production_monthly", "population"],
    build: buildR08,
  },
  {
    id: "r09",
    theme: "ekonomi-daerah",
    title: "Pariwisata dan Ekonomi Daerah",
    question: "Apakah provinsi yang lebih banyak dikunjungi wisatawan cenderung punya ekonomi lebih besar?",
    scope: "province",
    indicators: ["domestic_trips", "grdp", "hotel_occupancy"],
    build: buildR09,
  },
  {
    id: "r10",
    theme: "ekonomi-daerah",
    title: "Kemakmuran antar Provinsi",
    question: "Seberapa jauh beda PDRB per kapita antar provinsi?",
    scope: "province",
    indicators: ["grdp_per_capita"],
    build: buildR10,
  },
  {
    id: "r11",
    theme: "kesejahteraan",
    title: "Pertumbuhan Ekonomi dan Kemiskinan",
    question:
      "Apakah provinsi yang ekonominya tumbuh lebih cepat cenderung lebih cepat menurunkan kemiskinan?",
    scope: "province",
    indicators: ["grdp_growth", "poverty_rate"],
    build: buildR11,
  },
  {
    id: "r12",
    theme: "pasar-kerja",
    title: "Pendidikan dan Upah",
    question: "Seberapa besar beda upah antar jenjang pendidikan?",
    scope: "national",
    indicators: ["avg_wage_by_education"],
    build: buildR12,
  },
  {
    id: "r13",
    theme: "pasar-kerja",
    title: "Struktur Umur Penduduk",
    question: "Berapa banyak penduduk usia produktif dibanding penduduk yang ditanggung?",
    scope: "national",
    indicators: ["population_by_age", "dependency_ratio", "labor_force_participation"],
    build: buildR13,
  },
];

export function findRelation(id: RelationId): RelationDefinition {
  const relation = RELATIONS.find((item) => item.id === id);
  if (!relation) throw new Error(`Unknown relation ${id}`);
  return relation;
}
