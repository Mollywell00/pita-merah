// File name for a relation's PNG and CSV download. The name says what the file holds:
// site, relation, region scope, and period. Scope and period come from the rows in the file,
// not from the filters: a cross-province chart holds 38 provinces whatever province is selected.

import { NATIONAL_CODE, findRegion } from "@/etl/config/regions";
import type { CsvData } from "./csv";
import { formatPeriod } from "./format";

const SITE = "benang-merah";

/** "Nilai Tukar Petani & Kemiskinan Desa" -> "nilai-tukar-petani-kemiskinan-desa" */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function columnValues(csv: CsvData, header: string): string[] {
  const index = csv.header.indexOf(header);
  if (index === -1) return [];
  const values = csv.rows.map((row) => row[index]).filter((cell) => cell !== null && cell !== "");
  return [...new Set(values.map(String))];
}

/** "indonesia", "jawa-barat", "jawa-barat-dan-indonesia", "38-provinsi-dan-indonesia" */
function regionScope(codes: readonly string[]): string | null {
  if (codes.length === 0) return null;
  const national = codes.includes(NATIONAL_CODE);
  const provinces = codes.filter((code) => code !== NATIONAL_CODE);
  if (provinces.length === 0) return "indonesia";
  const scope =
    provinces.length === 1
      ? (findRegion(provinces[0])?.slug ?? provinces[0])
      : `${provinces.length}-provinsi`;
  return national ? `${scope}-dan-indonesia` : scope;
}

/** "2025", "mar-2025", "2015-sampai-2025", "feb-2024-sampai-feb-2026" */
function periodScope(periods: readonly string[]): string | null {
  if (periods.length === 0) return null;
  const sorted = [...periods].sort();
  const first = slugify(formatPeriod(sorted[0]));
  const last = slugify(formatPeriod(sorted[sorted.length - 1]));
  return first === last ? first : `${first}-sampai-${last}`;
}

/**
 * Download name without extension, e.g.
 * "benang-merah_r01_pendidikan-dan-kemiskinan_38-provinsi-dan-indonesia_2025".
 */
export function exportFileName(relationId: string, title: string, csv: CsvData): string {
  return [
    SITE,
    relationId,
    slugify(title),
    regionScope(columnValues(csv, "kode_wilayah")),
    periodScope(columnValues(csv, "periode")),
  ]
    .filter((part): part is string => Boolean(part))
    .join("_");
}
