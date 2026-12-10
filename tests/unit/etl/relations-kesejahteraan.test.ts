// Tahap 2b: the R1, R3, R6, and R11 build functions.

import { describe, expect, it } from "vitest";
import type { IndicatorFile, Observation } from "@/etl/lib/types.ts";
import { marchAsYear, povertyByArea } from "@/etl/relations/poverty.ts";
import { buildR01 } from "@/etl/relations/r01.ts";
import { buildR03 } from "@/etl/relations/r03.ts";
import { buildR06 } from "@/etl/relations/r06.ts";
import { buildR11, marchToMarchChange } from "@/etl/relations/r11.ts";

const obs = (
  period: string,
  value: number | null,
  breakdown?: Record<string, string>,
  region = "3200",
): Observation => ({
  region,
  period,
  periodType: period.length === 4 ? "year" : "month",
  value,
  ...(breakdown ? { breakdown } : {}),
});

const file = (id: string, observations: Observation[]): IndicatorFile => ({
  id,
  title: id,
  unit: "percent",
  decimals: 2,
  source: { name: "BPS", bpsVar: 1 },
  fetchedAt: "2026-12-10T00:00:00.000Z",
  releasedAt: null,
  latestPeriod: null,
  observations,
});

const poverty = file("poverty_rate", [
  obs("2024-03", 7.46, { area: "total" }),
  obs("2024-09", 7.08, { area: "total" }),
  obs("2025-03", 7.02, { area: "total" }),
  obs("2025-03", 9.5, { area: "rural" }),
  obs("2025-03", 6.1, { area: "urban" }),
]);

describe("poverty helpers", () => {
  it("picks one area and keeps both rounds", () => {
    expect(povertyByArea(poverty.observations, "total").map((row) => row.period)).toEqual([
      "2024-03",
      "2024-09",
      "2025-03",
    ]);
  });

  it("marchAsYear keeps March only and shortens the period", () => {
    const march = marchAsYear(povertyByArea(poverty.observations, "total"));
    expect(march.map((row) => [row.period, row.periodType, row.value])).toEqual([
      ["2024", "year", 7.46],
      ["2025", "year", 7.02],
    ]);
  });
});

describe("buildR01", () => {
  it("joins schooling in year t with poverty in March t", () => {
    const { rows } = buildR01({
      mean_years_schooling: file("mean_years_schooling", [obs("2025", 9.5)]),
      poverty_rate: poverty,
    });
    expect(rows.find((row) => row.period === "2025")?.values).toEqual({ schooling: 9.5, poverty: 7.02 });
    expect(rows.find((row) => row.period === "2024")?.values).toEqual({ schooling: null, poverty: 7.46 });
  });
});

describe("buildR03", () => {
  it("keeps each series on its own periods", () => {
    const { rows } = buildR03({
      poverty_rate: poverty,
      unemployment_rate: file("unemployment_rate", [obs("2025-02", 6.7)]),
    });
    expect(rows.find((row) => row.period === "2025-02")?.values).toEqual({
      poverty: null,
      unemployment: 6.7,
    });
    expect(rows.find((row) => row.period === "2024-09")?.values).toEqual({
      poverty: 7.08,
      unemployment: null,
    });
  });
});

describe("buildR06", () => {
  it("uses annual NTP (all subsectors) and rural poverty in March", () => {
    const { rows } = buildR06({
      farmer_terms_of_trade: file("farmer_terms_of_trade", [
        obs("2025", 114.69, { subsector: "all" }),
        obs("2025-03", 999, { subsector: "all" }),
        obs("2025", 120, { subsector: "food_crops" }),
      ]),
      poverty_rate: poverty,
    });
    expect(rows).toEqual([{ region: "3200", period: "2025", values: { ntp: 114.69, rural_poverty: 9.5 } }]);
  });
});

describe("marchToMarchChange (R11)", () => {
  const march = [
    obs("2023", 7.62),
    obs("2024", 7.46),
    obs("2025", 7.02),
    obs("2024", null, undefined, "9500"),
    obs("2025", 30.1, undefined, "9500"),
  ].map((row) => ({ ...row, periodType: "year" as const }));

  it("stores March t+1 minus March t at period t", () => {
    const { change, start, end } = marchToMarchChange(march);
    const at = (rows: Observation[], period: string, region = "3200") =>
      rows.find((row) => row.period === period && row.region === region)?.value;
    expect(at(change, "2023")).toBe(-0.16);
    expect(at(change, "2024")).toBe(-0.44);
    expect(at(start, "2024")).toBe(7.46);
    expect(at(end, "2024")).toBe(7.02);
  });

  it("skips the last year (no March t+1 yet) and keeps null when a side is null", () => {
    const { change } = marchToMarchChange(march);
    expect(change.some((row) => row.period === "2025")).toBe(false);
    expect(change.find((row) => row.region === "9500" && row.period === "2024")?.value).toBeNull();
  });

  it("buildR11 joins growth in year t with the change", () => {
    const { rows } = buildR11({
      grdp_growth: file("grdp_growth", [obs("2024", 4.95)]),
      poverty_rate: poverty,
    });
    expect(rows.find((row) => row.period === "2024")?.values).toEqual({
      growth: 4.95,
      poverty_change: -0.44,
      poverty_start: 7.46,
      poverty_end: 7.02,
    });
  });
});
