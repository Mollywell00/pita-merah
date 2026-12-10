// Data quality checks (docs/ALUR-KERJA.md § 2.1).
// Errors stop the pipeline for this indicator. Warnings are reported only.

import type { IndicatorConfig } from "../config/indicators.ts";
import { PAPUA_SPLIT_CODES, PROVINCES } from "../config/regions.ts";
import type { JoinedRow, Observation, QualityIssue } from "../lib/types.ts";
import { seriesKey } from "./normalize.ts";

const COMPLETENESS_FROM_YEAR = 2022;
// BPS has no data for the Papua split provinces in 2022–2023 for several indicators.
// Until this year, a missing split province is a warning, not an error.
const PAPUA_SPLIT_GRACE_LAST_YEAR = 2023;
const EXTREME_CHANGE_RATIO = 0.5;
const MAX_LISTED = 5;

function list(items: string[]): string {
  const shown = items.slice(0, MAX_LISTED).join(", ");
  return items.length > MAX_LISTED ? `${shown} (+${items.length - MAX_LISTED})` : shown;
}

// Latest period that has at least one value. Sub-annual periods win over annual ones.
export function latestPeriod(rows: Observation[]): string | null {
  const withValue = rows.filter((row) => row.value !== null);
  const monthly = withValue.filter((row) => row.periodType === "month").map((row) => row.period);
  const pool = monthly.length > 0 ? monthly : withValue.map((row) => row.period);
  return pool.length === 0 ? null : pool.sort().at(-1)!;
}

export function checkQuality(
  rows: Observation[],
  config: IndicatorConfig,
  previousLatest: string | null,
): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const [min, max] = config.range;

  if (rows.every((row) => row.value === null)) {
    issues.push({ level: "error", check: "empty", message: "No values at all" });
    return issues;
  }

  // Range
  const outOfRange = rows.filter((row) => row.value !== null && (row.value < min || row.value > max));
  if (outOfRange.length > 0) {
    issues.push({
      level: "error",
      check: "range",
      message: `${outOfRange.length} value(s) outside [${min}, ${max}]: ${list(
        outOfRange.map((row) => `${row.region} ${row.period}=${row.value}`),
      )}`,
    });
  }

  // Duplicates
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const row of rows) {
    const key = `${row.period}#${seriesKey(row)}`;
    if (seen.has(key)) duplicates.push(key);
    seen.add(key);
  }
  if (duplicates.length > 0) {
    issues.push({ level: "error", check: "duplicates", message: `Duplicate rows: ${list(duplicates)}` });
  }

  // Completeness: all 38 provinces from 2022 on, for every period that has data
  if (config.dimension.kind === "region") {
    const byPeriod = new Map<string, Observation[]>();
    for (const row of rows) {
      if (Number(row.period.slice(0, 4)) < COMPLETENESS_FROM_YEAR) continue;
      byPeriod.set(row.period, [...(byPeriod.get(row.period) ?? []), row]);
    }
    const gracePeriods: string[] = [];
    for (const [period, periodRows] of byPeriod) {
      if (periodRows.every((row) => row.value === null)) continue;
      const missing = PROVINCES.filter(
        (province) => !periodRows.some((row) => row.region === province.code && row.value !== null),
      ).map((province) => province.code);
      const inGrace = Number(period.slice(0, 4)) <= PAPUA_SPLIT_GRACE_LAST_YEAR;
      const graced = inGrace ? missing.filter((code) => PAPUA_SPLIT_CODES.includes(code)) : [];
      const blocking = missing.filter((code) => !graced.includes(code));
      if (graced.length > 0) gracePeriods.push(period);
      if (blocking.length > 0) {
        issues.push({
          level: "error",
          check: "completeness",
          message: `${period}: ${blocking.length} province(s) without value: ${list(blocking)}`,
        });
      }
    }
    if (gracePeriods.length > 0) {
      issues.push({
        level: "warning",
        check: "completeness-papua-split",
        message: `Papua split province(s) without value in ${gracePeriods.length} period(s): ${list(gracePeriods.sort())}`,
      });
    }
  }

  // Extreme change between consecutive periods (not for rates, which swing around zero)
  if (config.unit !== "percent") {
    const bySeries = new Map<string, Observation[]>();
    for (const row of rows) {
      if (row.value === null) continue;
      const key = `${row.periodType}#${seriesKey(row)}`;
      bySeries.set(key, [...(bySeries.get(key) ?? []), row]);
    }
    const jumps: string[] = [];
    for (const seriesRows of bySeries.values()) {
      const sorted = [...seriesRows].sort((a, b) => a.period.localeCompare(b.period));
      for (let i = 1; i < sorted.length; i += 1) {
        const previous = sorted[i - 1].value!;
        const current = sorted[i].value!;
        if (previous !== 0 && Math.abs(current - previous) / Math.abs(previous) > EXTREME_CHANGE_RATIO) {
          jumps.push(`${sorted[i].region} ${sorted[i - 1].period}→${sorted[i].period}`);
        }
      }
    }
    if (jumps.length > 0) {
      issues.push({
        level: "warning",
        check: "extreme-change",
        message: `${jumps.length} change(s) > ${EXTREME_CHANGE_RATIO * 100}%: ${list(jumps)}`,
      });
    }
  }

  // The latest period must not move backwards
  const latest = latestPeriod(rows);
  if (previousLatest && latest && latest < previousLatest) {
    issues.push({
      level: "error",
      check: "latest-period",
      message: `Latest period ${latest} is older than stored ${previousLatest}`,
    });
  }

  return issues;
}

// Checks after step 5 (join and compute). Range and completeness were checked per indicator.
export function checkRelationRows(rows: JoinedRow[]): QualityIssue[] {
  const issues: QualityIssue[] = [];
  if (rows.every((row) => Object.values(row.values).every((value) => value === null))) {
    issues.push({ level: "error", check: "empty", message: "No values at all" });
    return issues;
  }
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const row of rows) {
    const key = `${row.period}#${seriesKey(row)}`;
    if (seen.has(key)) duplicates.push(key);
    seen.add(key);
  }
  if (duplicates.length > 0) {
    issues.push({ level: "error", check: "duplicates", message: `Duplicate rows: ${list(duplicates)}` });
  }
  return issues;
}
