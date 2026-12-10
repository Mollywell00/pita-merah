import { describe, expect, it } from "vitest";
import { INDICATORS, type IndicatorConfig } from "@/etl/config/indicators.ts";
import { cleanLabel, fillMissing, normalizeCells, toNumber, toPeriod } from "@/etl/steps/normalize.ts";
import { parseDataResponse, type RawCell } from "@/etl/steps/parse.ts";
import { validateDataResponse } from "@/etl/steps/validate.ts";
import { loadFixture } from "./fixtures.ts";

function cell(overrides: Partial<RawCell> = {}): RawCell {
  return {
    vervar: { val: 1100, label: "ACEH" },
    turvar: { val: 0, label: "Tidak ada" },
    tahun: { val: 125, label: "2025" },
    turtahun: { val: 0, label: "Tahun" },
    value: 1,
    ...overrides,
  };
}

const REGION_CONFIG: IndicatorConfig = {
  id: "test",
  title: "Test",
  bpsVar: 1,
  unit: "rupiah",
  decimals: 0,
  startYear: 2020,
  range: [0, 1e12],
  dimension: { kind: "region" },
};

describe("cleanLabel", () => {
  it("removes HTML tags and extra spaces", () => {
    expect(cleanLabel("  <b>MAKANAN</b>   dan  minuman ")).toBe("MAKANAN dan minuman");
  });
});

describe("toPeriod", () => {
  it.each([
    ["2025", "Tahun", "2025", "year", false],
    ["2025", "Tahunan", "2025", "year", true],
    ["2025", "Februari ", "2025-02", "month", false],
    ["2025", "Semester 1 (Maret)", "2025-03", "month", false],
    ["2025", "Semester 2 (September)", "2025-09", "month", false],
  ])("%s + %s -> %s", (year, turtahun, period, periodType, isAnnualAggregate) => {
    expect(toPeriod(year, turtahun)).toEqual({ period, periodType, isAnnualAggregate });
  });

  it("throws on an unknown label", () => {
    expect(() => toPeriod("2025", "Triwulan I")).toThrow(/Unknown turtahun/);
  });

  it("throws on a bad year", () => {
    expect(() => toPeriod("25", "Tahun")).toThrow(/Unexpected year/);
  });
});

describe("toNumber", () => {
  it.each([
    [12.5, 12.5],
    [0, 0],
    ["7.25", 7.25],
    ["-3", -3],
    ["-", null],
    ["…", null],
    ["", null],
    [null, null],
    [Number.NaN, null],
  ])("%s -> %s", (input, expected) => {
    expect(toNumber(input)).toBe(expected);
  });
});

describe("normalizeCells", () => {
  it("applies the multiplier and keeps null as null", () => {
    const rows = normalizeCells(
      [cell({ value: 2 }), cell({ vervar: { val: 1200, label: "SUMUT" }, value: "-" })],
      { ...REGION_CONFIG, multiplier: 1000 },
    );
    expect(rows).toEqual([
      { region: "1100", period: "2025", periodType: "year", value: 2000 },
      { region: "1200", period: "2025", periodType: "year", value: null },
    ]);
  });

  it("keeps only the selected turvar codes", () => {
    const config = { ...REGION_CONFIG, turvar: { key: "area", values: { 434: "total" } } };
    const rows = normalizeCells(
      [cell({ turvar: { val: 434, label: "Jumlah" } }), cell({ turvar: { val: 433, label: "Perdesaan" } })],
      config,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].breakdown).toEqual({ area: "total" });
  });

  it("throws when the variable has a turvar the registry does not know", () => {
    expect(() => normalizeCells([cell({ turvar: { val: 9, label: "Laki-laki" } })], REGION_CONFIG)).toThrow(
      /no turvar config/,
    );
  });

  it("throws on an unknown region code", () => {
    expect(() => normalizeCells([cell({ vervar: { val: 1234, label: "X" } })], REGION_CONFIG)).toThrow(
      /unknown region code 1234/,
    );
  });

  it("maps category dimensions to the national region", () => {
    const config: IndicatorConfig = {
      ...REGION_CONFIG,
      dimension: { kind: "category", key: "education", categories: { 1: "primary" } },
    };
    const rows = normalizeCells([cell({ vervar: { val: 1, label: "SD" } })], config);
    expect(rows[0]).toMatchObject({ region: "9999", breakdown: { education: "primary" } });
  });

  it("drops the annual aggregate when the registry says so", () => {
    const rows = normalizeCells(
      [cell({ turtahun: { val: 1, label: "Februari" } }), cell({ turtahun: { val: 3, label: "Tahunan" } })],
      { ...REGION_CONFIG, dropAnnualAggregate: true },
    );
    expect(rows.map((row) => row.period)).toEqual(["2025-02"]);
  });

  // Every registry entry must normalize its own fixture without errors.
  it.each(INDICATORS.map((config) => [config.id, config] as const))(
    "normalizes the %s fixture",
    (_id, config) => {
      const response = validateDataResponse(loadFixture(config.bpsVar), config.id);
      expect(response).not.toBeNull();
      const rows = normalizeCells(parseDataResponse(response!), config);
      expect(rows.some((row) => row.value !== null)).toBe(true);
    },
  );
});

describe("fillMissing", () => {
  it("adds a null row for each series missing in a period", () => {
    const rows = fillMissing([
      { region: "1100", period: "2024", periodType: "year", value: 1 },
      { region: "1200", period: "2024", periodType: "year", value: 2 },
      { region: "1100", period: "2025", periodType: "year", value: 3 },
    ]);
    expect(rows).toContainEqual({ region: "1200", period: "2025", periodType: "year", value: null });
    expect(rows).toHaveLength(4);
  });
});
