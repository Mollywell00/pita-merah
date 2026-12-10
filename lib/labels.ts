// Display labels for breakdown keys from etl/config/indicators.ts.
// Order = natural order of the category (e.g. education levels from low to high).

export const EDUCATION_LABELS: Readonly<Record<string, string>> = {
  no_school: "Tidak/belum pernah sekolah",
  primary_incomplete: "Tidak tamat SD",
  primary_or_less: "SD ke bawah",
  primary: "SD",
  junior_high: "SMP",
  senior_high_general: "SMA",
  senior_high_vocational: "SMK",
  diploma: "Diploma",
  university: "Universitas",
};

export const EDUCATION_ORDER: readonly string[] = Object.keys(EDUCATION_LABELS);

export function educationLabel(code: string): string {
  return EDUCATION_LABELS[code] ?? code;
}

/** Education level inside a sentence, after "lulusan". */
export const EDUCATION_PHRASES: Readonly<Record<string, string>> = {
  primary_or_less: "SD ke bawah",
  primary: "SD",
  junior_high: "SMP",
  senior_high_general: "SMA",
  senior_high_vocational: "SMK",
  diploma: "diploma",
  university: "universitas",
};

/** Age groups from young to old (population_by_age). */
export const AGE_GROUPS: readonly string[] = [
  "0-4",
  "5-9",
  "10-14",
  "15-19",
  "20-24",
  "25-29",
  "30-34",
  "35-39",
  "40-44",
  "45-49",
  "50-54",
  "55-59",
  "60-64",
  "65-69",
  "70-74",
  "75+",
];

/** "0-4" -> "0–4", "75+" stays. */
export function ageLabel(group: string): string {
  return group.replace("-", "–");
}

export const SEX_LABELS: Readonly<Record<string, string>> = { male: "Laki-laki", female: "Perempuan" };

/** Sorts keys by EDUCATION_ORDER. Unknown keys go last. */
export function byEducationOrder(a: string, b: string): number {
  const rank = (key: string) => {
    const index = EDUCATION_ORDER.indexOf(key);
    return index === -1 ? EDUCATION_ORDER.length : index;
  };
  return rank(a) - rank(b);
}
