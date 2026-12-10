// Global filters live in the URL so that every view can be shared and bookmarked.
// ?provinsi=3200&periode=2025 — no param = national data, latest period.

import { NATIONAL_CODE, findRegion } from "@/etl/config/regions.ts";

export const FILTER_PARAMS = { region: "provinsi", year: "periode" } as const;

export type GlobalFilters = {
  region: string; // 4-digit code; NATIONAL_CODE when no province is selected
  year: string | null; // "2025"; null = latest available period
};

export const DEFAULT_FILTERS: GlobalFilters = { region: NATIONAL_CODE, year: null };

export type ParamReader = { get(name: string): string | null };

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

/** Link to a theme page (and a card on it), with the province and year as filters. */
export function themeHref(slug: string, region: string | null, year: string | null, hash?: string): string {
  const params = new URLSearchParams();
  if (region && region !== NATIONAL_CODE) params.set(FILTER_PARAMS.region, region);
  if (year) params.set(FILTER_PARAMS.year, year);
  const query = params.toString();
  return `/tema/${slug}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}

const PROVINCE_PATH = /^\/provinsi\/(\d{4})$/;

/** Province page paths: /provinsi/3200. */
export function provincePath(code: string): string {
  return `/provinsi/${code}`;
}

/** The province of a /provinsi/[kode] path, or null for any other page. */
export function provinceFromPath(pathname: string): string | null {
  const code = PROVINCE_PATH.exec(pathname)?.[1];
  return code && findRegion(code) && code !== NATIONAL_CODE ? code : null;
}

/** Pages about the site itself: their content does not change with the filters, so none are shown. */
export const FILTERLESS_PATHS: readonly string[] = ["/metodologi", "/kalender", "/design-system"];

/** False on pages where the global filters have no effect. */
export function showsGlobalFilters(pathname: string): boolean {
  return !FILTERLESS_PATHS.includes(pathname);
}

/** The compare page has its own two province pickers, so the global province filter is hidden there. */
export function showsRegionFilter(pathname: string): boolean {
  return pathname !== "/bandingkan";
}

/**
 * Where a filter change leads. On a province page the province is part of the path:
 * another province opens its page, and "Indonesia (nasional)" opens the dashboard.
 * Everywhere else the filters stay in the query string of the same page.
 */
export function filterHref(pathname: string, current: string, next: GlobalFilters): string {
  if (provinceFromPath(pathname) === null) {
    const query = writeFilters(current, next);
    return query ? `${pathname}?${query}` : pathname;
  }
  const query = writeFilters(current, { ...next, region: NATIONAL_CODE });
  const target = next.region === NATIONAL_CODE ? "/dashboard" : provincePath(next.region);
  return query ? `${target}?${query}` : target;
}

/** Query for navigation links: the global filters, plus the province of a /provinsi/[kode] page. */
export function navQuery(pathname: string, current: string): string {
  const code = provinceFromPath(pathname);
  if (code === null) return filterQuery(current);
  const params = new URLSearchParams(filterQuery(current));
  params.set(FILTER_PARAMS.region, code);
  return `?${params.toString()}`;
}

export type SearchParams = Record<string, string | string[] | undefined>;

/** A ParamReader over a page's resolved searchParams (repeated params are ignored). */
export function paramReader(params: SearchParams): ParamReader {
  return { get: (name) => (typeof params[name] === "string" ? (params[name] as string) : null) };
}

export const COMPARE_PARAMS = { a: "a", b: "b" } as const;

export type ComparePair = { a: string | null; b: string | null };

function provinceCode(value: string | null): string | null {
  return value !== null && value !== NATIONAL_CODE && findRegion(value) ? value : null;
}

/** The two provinces of /bandingkan?a=&b=. Invalid or national codes become null. */
export function readComparePair(params: ParamReader): ComparePair {
  return { a: provinceCode(params.get(COMPARE_PARAMS.a)), b: provinceCode(params.get(COMPARE_PARAMS.b)) };
}

/** /bandingkan URL for a pair; other params (the period) are kept. */
export function compareHref(current: string, pair: ComparePair): string {
  const params = new URLSearchParams(current);
  for (const key of ["a", "b"] as const) {
    const code = pair[key];
    if (code) params.set(COMPARE_PARAMS[key], code);
    else params.delete(COMPARE_PARAMS[key]);
  }
  const query = params.toString();
  return query ? `/bandingkan?${query}` : "/bandingkan";
}
