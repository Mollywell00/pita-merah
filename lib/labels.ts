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

/** Sorts keys by EDUCATION_ORDER. Unknown keys go last. */
export function byEducationOrder(a: string, b: string): number {
  const rank = (key: string) => {
    const index = EDUCATION_ORDER.indexOf(key);
    return index === -1 ? EDUCATION_ORDER.length : index;
  };
  return rank(a) - rank(b);
}
