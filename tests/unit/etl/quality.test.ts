import { describe, expect, it } from "vitest";
import type { IndicatorConfig } from "@/etl/config/indicators.ts";
import { PAPUA_SPLIT_CODES, PROVINCES } from "@/etl/config/regions.ts";
import type { Observation } from "@/etl/lib/types.ts";
import { checkQuality, latestPeriod } from "@/etl/steps/quality.ts";

const CONFIG: IndicatorConfig = {
  id: "test",
  title: "Test",
  bpsVar: 1,
  unit: "percent",
  decimals: 2,
  startYear: 2020,
  range: [0, 100],
  dimension: { kind: "region" },
};

function allProvinces(period: string, value = 10, skip: readonly string[] = []): Observation[] {
  return PROVINCES.filter((province) => !skip.includes(province.code)).map((province) => ({
    region: province.code,
    period,
    periodType: period.length === 4 ? "year" : "month",
    value,
  }));
}

function checks(rows: Observation[], config = CONFIG, previous: string | null = null) {
  return checkQuality(rows, config, previous).map((issue) => `${issue.level}:${issue.check}`);
}

describe("checkQuality", () => {
  it("passes complete, in-range data", () => {
    expect(checks(allProvinces("2025"))).toEqual([]);
  });

  it("fails when there are no values", () => {
    expect(checks([{ region: "1100", period: "2025", periodType: "year", value: null }])).toEqual([
      "error:empty",
    ]);
  });

  it("fails on values out of range", () => {
    expect(checks(allProvinces("2025", 120))).toContain("error:range");
  });

  it("fails on duplicates", () => {
    const rows = allProvinces("2025");
    expect(checks([...rows, rows[0]])).toContain("error:duplicates");
  });

  it("fails when a province is missing from 2022 on", () => {
    expect(checks(allProvinces("2025", 10, ["1100"]))).toContain("error:completeness");
  });

  it("ignores missing provinces before 2022", () => {
    expect(checks(allProvinces("2020", 10, ["1100"]))).toEqual([]);
  });

  it("only warns for Papua split provinces missing in 2022–2023", () => {
    const rows = [...allProvinces("2023", 10, PAPUA_SPLIT_CODES), ...allProvinces("2024")];
    expect(checks(rows)).toEqual(["warning:completeness-papua-split"]);
  });

  it("fails for Papua split provinces missing from 2024 on", () => {
    expect(checks(allProvinces("2024", 10, PAPUA_SPLIT_CODES))).toContain("error:completeness");
  });

  it("warns on extreme changes for non-percent units", () => {
    const config: IndicatorConfig = { ...CONFIG, unit: "rupiah", range: [0, 1e9] };
    const rows = [...allProvinces("2024", 100), ...allProvinces("2025", 100)];
    rows[rows.length - 1] = { ...rows[rows.length - 1], value: 200 };
    expect(checks(rows, config)).toEqual(["warning:extreme-change"]);
  });

  it("fails when the latest period moves backwards", () => {
    expect(checks(allProvinces("2024"), CONFIG, "2025")).toContain("error:latest-period");
  });
});

describe("latestPeriod", () => {
  it("prefers monthly periods over annual ones", () => {
    const rows: Observation[] = [
      { region: "1100", period: "2025", periodType: "year", value: 1 },
      { region: "1100", period: "2025-08", periodType: "month", value: 1 },
      { region: "1100", period: "2025-09", periodType: "month", value: null },
    ];
    expect(latestPeriod(rows)).toBe("2025-08");
  });

  it("returns null when there are no values", () => {
    expect(latestPeriod([])).toBeNull();
  });
});
