// Time-series helpers for line charts: period -> time, and line segments with breaks at gaps.

export type LineDatum = { period: string; value: number | null };
export type TimePoint = { period: string; value: number; t: number };

/** "2025-03" -> 2025.17; "2025" -> 2025.5 (mid-year). */
export function periodToTime(period: string): number {
  const [year, month] = period.split("-");
  return month ? Number(year) + (Number(month) - 1) / 12 : Number(year) + 0.5;
}

function monthsBetween(a: number, b: number): number {
  return Math.round((b - a) * 12);
}

/** Splits the series into drawable segments: a null value or a gap > maxGapMonths starts a new one. */
export function lineSegments(data: readonly LineDatum[], maxGapMonths: number): TimePoint[][] {
  const segments: TimePoint[][] = [];
  let current: TimePoint[] = [];
  for (const datum of [...data].sort((a, b) => periodToTime(a.period) - periodToTime(b.period))) {
    const t = periodToTime(datum.period);
    const previous = current.at(-1);
    if (datum.value === null || (previous && monthsBetween(previous.t, t) > maxGapMonths)) {
      if (current.length > 0) segments.push(current);
      current = [];
    }
    if (datum.value !== null) current.push({ period: datum.period, value: datum.value, t });
  }
  if (current.length > 0) segments.push(current);
  return segments;
}
