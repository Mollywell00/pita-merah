// Global filters live in the URL so that every view can be shared and bookmarked.
// ?provinsi=3200&periode=2025 — no param = national data, latest period.

import { NATIONAL_CODE, findRegion } from "@/etl/config/regions.ts";

export const FILTER_PARAMS = { region: "provinsi", year: "periode" } as const;

export type GlobalFilters = {
  region: string; // 4-digit code; NATIONAL_CODE when no province is selected
  year: string | null; // "2025"; null = latest available period
};

export const DEFAULT_FILTERS: GlobalFilters = { region: NATIONAL_CODE, year: null };

type ParamReader = { get(name: string): string | null };

/** Reads the filters from URL search params. Invalid values fall back to the defaults. */
export function readFilters(params: ParamReader, years: readonly string[]): GlobalFilters {
  const region = params.get(FILTER_PARAMS.region);
  const year = params.get(FILTER_PARAMS.year);
  return {
    region: region && findRegion(region) ? region : DEFAULT_FILTERS.region,
    year: year && years.includes(year) ? year : DEFAULT_FILTERS.year,
  };
}

/** Writes the filters into a query string. Default values are left out to keep URLs short. */
export function writeFilters(current: string, filters: GlobalFilters): string {
  const params = new URLSearchParams(current);
  if (filters.region === DEFAULT_FILTERS.region) params.delete(FILTER_PARAMS.region);
  else params.set(FILTER_PARAMS.region, filters.region);
  // year null = latest period (the default)
  if (filters.year === null) params.delete(FILTER_PARAMS.year);
  else params.set(FILTER_PARAMS.year, filters.year);
  return params.toString();
}

/** Keeps only the global filter params, for links to other pages. */
export function filterQuery(current: string): string {
  const source = new URLSearchParams(current);
  const params = new URLSearchParams();
  for (const name of Object.values(FILTER_PARAMS)) {
    const value = source.get(name);
    if (value) params.set(name, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}
