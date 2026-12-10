// Step 4: turn raw BPS cells into Observation rows (tidy format).

import type { IndicatorConfig } from "../config/indicators.ts";
import { NATIONAL_CODE, findRegion } from "../config/regions.ts";
import type { Observation, PeriodType } from "../lib/types.ts";
import type { RawCell } from "./parse.ts";

const MONTHS = [
  "januari",
  "februari",
  "maret",
  "april",
  "mei",
  "juni",
  "juli",
  "agustus",
  "september",
  "oktober",
  "november",
  "desember",
];

// Removes HTML tags and extra whitespace from BPS labels.
export function cleanLabel(label: string): string {
  return label
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type ParsedPeriod = { period: string; periodType: PeriodType; isAnnualAggregate: boolean };

// Maps a year label and a turtahun label to a standard period.
// turtahun codes differ between variables, so the label is used, not the code.
// Survey rounds are stored by survey month: "Semester 1 (Maret)" -> "YYYY-03".
export function toPeriod(yearLabel: string, turtahunLabel: string): ParsedPeriod {
  const year = cleanLabel(yearLabel);
  if (!/^\d{4}$/.test(year)) throw new Error(`Unexpected year label "${yearLabel}"`);

  const label = cleanLabel(turtahunLabel).toLowerCase();
  if (label === "tahun") return { period: year, periodType: "year", isAnnualAggregate: false };
  if (label === "tahunan") return { period: year, periodType: "year", isAnnualAggregate: true };

  const inParentheses = /\(([^)]+)\)/.exec(label)?.[1]?.trim();
  const monthIndex = MONTHS.indexOf(inParentheses ?? label);
  if (monthIndex >= 0) {
    const month = String(monthIndex + 1).padStart(2, "0");
    return { period: `${year}-${month}`, periodType: "month", isAnnualAggregate: false };
  }
  throw new Error(`Unknown turtahun label "${turtahunLabel}"`);
}

// Converts a BPS value to a number. Non-numeric markers ("-", "…", "") become null.
export function toNumber(value: number | string | null): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const text = value.trim();
    return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : null;
  }
  return null;
}

function seriesKey(observation: Pick<Observation, "region" | "breakdown">): string {
  const breakdown = observation.breakdown ?? {};
  const parts = Object.keys(breakdown)
    .sort()
    .map((key) => `${key}=${breakdown[key]}`);
  return [observation.region, ...parts].join("|");
}

export function normalizeCells(cells: RawCell[], config: IndicatorConfig): Observation[] {
  const rows: Observation[] = [];

  for (const cell of cells) {
    const breakdown: Record<string, string> = {};

    if (config.turvar) {
      const key = config.turvar.values[cell.turvar.val];
      if (key === undefined) continue; // turvar not selected
      breakdown[config.turvar.key] = key;
    } else if (cell.turvar.val !== 0) {
      throw new Error(
        `${config.id}: variable has turvar "${cleanLabel(cell.turvar.label)}" but the registry has no turvar config`,
      );
    }

    let region: string;
    if (config.dimension.kind === "region") {
      region = String(cell.vervar.val);
      if (!findRegion(region)) {
        throw new Error(`${config.id}: unknown region code ${region} ("${cleanLabel(cell.vervar.label)}")`);
      }
    } else {
      const key = config.dimension.categories[cell.vervar.val];
      if (key === undefined) continue; // category not selected
      region = NATIONAL_CODE;
      breakdown[config.dimension.key] = key;
    }

    const period = toPeriod(cell.tahun.label, cell.turtahun.label);
    if (period.isAnnualAggregate && config.dropAnnualAggregate) continue;

    const raw = toNumber(cell.value);
    const value = raw === null ? null : raw * (config.multiplier ?? 1);

    rows.push({
      region,
      period: period.period,
      periodType: period.periodType,
      ...(Object.keys(breakdown).length > 0 ? { breakdown } : {}),
      value,
    });
  }

  return sortObservations(fillMissing(rows));
}

// Adds null rows so that every period with data lists every series.
export function fillMissing(rows: Observation[]): Observation[] {
  const series = new Map<string, Pick<Observation, "region" | "breakdown">>();
  const periods = new Map<string, PeriodType>();
  const present = new Set<string>();

  for (const row of rows) {
    const key = seriesKey(row);
    series.set(key, { region: row.region, breakdown: row.breakdown });
    periods.set(row.period, row.periodType);
    present.add(`${row.period}#${key}`);
  }

  const filled = [...rows];
  for (const [period, periodType] of periods) {
    for (const [key, item] of series) {
      if (present.has(`${period}#${key}`)) continue;
      filled.push({
        region: item.region,
        period,
        periodType,
        ...(item.breakdown ? { breakdown: item.breakdown } : {}),
        value: null,
      });
    }
  }
  return filled;
}

export function sortObservations(rows: Observation[]): Observation[] {
  return [...rows].sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.region.localeCompare(b.region) ||
      seriesKey(a).localeCompare(seriesKey(b)),
  );
}

export { seriesKey };
