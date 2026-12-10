// Shared ETL types. See docs/PERATURAN-PROYEK.md § 5.

export type PeriodType = "year" | "month";

export type Unit =
  "percent" | "person" | "rupiah" | "rupiah_per_kg" | "index" | "ratio" | "year" | "ton" | "trip";

// One number. Missing data is null, never 0.
export type Observation = {
  region: string; // 4-digit BPS code; "9999" = national
  period: string; // "2025" or "2025-08"
  periodType: PeriodType;
  breakdown?: Record<string, string>;
  value: number | null;
};

export type IndicatorFile = {
  id: string;
  title: string;
  unit: Unit;
  decimals: number;
  source: { name: "BPS"; bpsVar: number | null; derivedFrom?: string[] };
  fetchedAt: string; // when the ETL fetched the data (ISO timestamp)
  releasedAt: string | null; // newest BPS "last_update" date of the variable (YYYY-MM-DD)
  latestPeriod: string | null;
  observations: Observation[];
};

export type ThemeSlug = "pasar-kerja" | "kesejahteraan" | "daya-beli" | "ekonomi-daerah";

export type RelationId =
  "r01" | "r02" | "r03" | "r04" | "r05" | "r06" | "r07" | "r08" | "r09" | "r10" | "r11" | "r12" | "r13";

// Step 5 output: one row per region + period (+ remaining breakdown), one value per input key.
export type JoinedRow = {
  region: string;
  period: string;
  breakdown?: Record<string, string>;
  values: Record<string, number | null>;
};

export type RelationIndicator = Pick<
  IndicatorFile,
  "id" | "title" | "unit" | "decimals" | "source" | "fetchedAt" | "releasedAt" | "latestPeriod"
>;

export type RelationFile = {
  id: RelationId;
  theme: ThemeSlug;
  title: string;
  question: string; // card title, always a question (PERATURAN-PROYEK.md § 10)
  scope: "province" | "national"; // national = no province filter (RISET-API.md § 4 E)
  generatedAt: string;
  latestPeriod: string | null;
  indicators: RelationIndicator[];
  notes: string[]; // methodology notes shown in the card meta
  rows: JoinedRow[];
};

export type QualityIssue = {
  level: "error" | "warning";
  check: string;
  message: string;
};
