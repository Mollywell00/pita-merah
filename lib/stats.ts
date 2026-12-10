// Small statistics helpers for relation answers. Correlation describes a pattern, never a cause
// (PERATURAN-PROYEK.md § 5.6).

export const MIN_CORRELATION_POINTS = 5;

/** Pearson correlation coefficient. null when there are too few points or no spread. */
export function pearson(pairs: readonly { x: number; y: number }[]): number | null {
  const n = pairs.length;
  if (n < MIN_CORRELATION_POINTS) return null;
  const meanX = pairs.reduce((sum, pair) => sum + pair.x, 0) / n;
  const meanY = pairs.reduce((sum, pair) => sum + pair.y, 0) / n;
  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  for (const { x, y } of pairs) {
    covariance += (x - meanX) * (y - meanY);
    varianceX += (x - meanX) ** 2;
    varianceY += (y - meanY) ** 2;
  }
  if (varianceX === 0 || varianceY === 0) return null;
  return covariance / Math.sqrt(varianceX * varianceY);
}

export type CorrelationStrength = "none" | "weak" | "moderate" | "strong";

/** Common rule-of-thumb bands for |r|. */
export function correlationStrength(r: number): CorrelationStrength {
  const size = Math.abs(r);
  if (size < 0.1) return "none";
  if (size < 0.3) return "weak";
  if (size < 0.5) return "moderate";
  return "strong";
}

export const STRENGTH_LABELS: Record<CorrelationStrength, string> = {
  none: "hampir tidak ada",
  weak: "lemah",
  moderate: "sedang",
  strong: "kuat",
};
