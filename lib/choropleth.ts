// Class breaks and ranks for the province choropleth (components/charts/province-map.tsx).
// Pure functions: the same input always gives the same classes, so the map and its legend agree.

export const CHOROPLETH_CLASSES = 5;

/** Quantile of sorted values, linear interpolation between the closest ranks (the R-7 / d3 method). */
function quantileSorted(sorted: readonly number[], p: number): number {
  const position = (sorted.length - 1) * p;
  const below = Math.floor(position);
  const above = Math.min(sorted.length - 1, below + 1);
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
}

/**
 * Thresholds that split the values into `classes` groups of about equal size (quantile classes).
 * Returns `classes - 1` ascending thresholds; empty for no values.
 */
export function quantileBreaks(values: readonly number[], classes = CHOROPLETH_CLASSES): number[] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  return Array.from({ length: classes - 1 }, (_, i) => quantileSorted(sorted, (i + 1) / classes));
}

/** Class of a value: 0 (lowest) to breaks.length (highest). A value equal to a threshold goes up. */
export function classIndex(value: number, breaks: readonly number[]): number {
  let index = 0;
  while (index < breaks.length && value >= breaks[index]) index += 1;
  return index;
}

export type LegendClass = { index: number; min: number; max: number };

/** The value range that each class actually holds. Classes with no values are left out. */
export function legendClasses(values: readonly number[], breaks: readonly number[]): LegendClass[] {
  const classes = new Map<number, LegendClass>();
  for (const value of values) {
    const index = classIndex(value, breaks);
    const current = classes.get(index);
    classes.set(
      index,
      current
        ? { index, min: Math.min(current.min, value), max: Math.max(current.max, value) }
        : { index, min: value, max: value },
    );
  }
  return [...classes.values()].sort((a, b) => a.index - b.index);
}
