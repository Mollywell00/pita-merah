import { describe, expect, it } from "vitest";
import { INDICATORS } from "@/etl/config/indicators.ts";
import { completeRows, joinByRegionPeriod, selectBreakdown } from "@/etl/lib/join.ts";
import type { Observation, RelationFile } from "@/etl/lib/types.ts";
import { RELATIONS } from "@/etl/relations/registry.ts";
import { checkRelationRows } from "@/etl/steps/quality.ts";
import { serializeRelation } from "@/etl/steps/save.ts";
import { latestReleaseDate, validateDataResponse } from "@/etl/steps/validate.ts";
import { loadFixture } from "./fixtures.ts";

const obs = (
  region: string,
  period: string,
  value: number | null,
  breakdown?: Record<string, string>,
): Observation => ({ region, period, periodType: "year", value, ...(breakdown ? { breakdown } : {}) });

describe("selectBreakdown", () => {
  it("keeps matching rows and removes the matched keys", () => {
    const rows = [
      obs("1100", "2025", 1, { price_basis: "current" }),
      obs("1100", "2025", 2, { price_basis: "constant_2010" }),
      obs("1100", "2025", 3, { price_basis: "current", area: "rural" }),
    ];
    expect(selectBreakdown(rows, { price_basis: "current" })).toEqual([
      obs("1100", "2025", 1),
      obs("1100", "2025", 3, { area: "rural" }),
    ]);
  });
});

describe("joinByRegionPeriod", () => {
  it("joins on region + period and fills missing inputs with null", () => {
    const rows = joinByRegionPeriod({
      schooling: [obs("1100", "2025", 9.5), obs("1200", "2025", 9.8)],
      poverty: [obs("1100", "2025", 14.2), obs("1100", "2024", 14.5)],
    });
    expect(rows).toEqual([
      { region: "1100", period: "2024", values: { schooling: null, poverty: 14.5 } },
      { region: "1100", period: "2025", values: { schooling: 9.5, poverty: 14.2 } },
      { region: "1200", period: "2025", values: { schooling: 9.8, poverty: null } },
    ]);
  });

  it("never turns a missing value into 0", () => {
    const rows = joinByRegionPeriod({ a: [obs("1100", "2025", null)], b: [obs("1100", "2025", 0)] });
    expect(rows[0].values).toEqual({ a: null, b: 0 });
  });

  it("keeps breakdowns apart", () => {
    const rows = joinByRegionPeriod({
      wage: [
        obs("9999", "2025", 1, { education: "primary" }),
        obs("9999", "2025", 2, { education: "university" }),
      ],
    });
    expect(rows).toHaveLength(2);
  });

  it("throws on two values for the same key", () => {
    expect(() => joinByRegionPeriod({ a: [obs("1100", "2025", 1), obs("1100", "2025", 2)] })).toThrow(
      /Duplicate value/,
    );
  });

  it("completeRows keeps rows with every value", () => {
    const rows = joinByRegionPeriod({
      a: [obs("1100", "2025", 1), obs("1200", "2025", 2)],
      b: [obs("1100", "2025", 3)],
    });
    expect(completeRows(rows).map((row) => row.region)).toEqual(["1100"]);
  });
});

describe("checkRelationRows", () => {
  it("fails on empty and duplicate rows", () => {
    const empty = [{ region: "1100", period: "2025", values: { a: null } }];
    expect(checkRelationRows(empty).map((issue) => issue.check)).toEqual(["empty"]);
    const row = { region: "1100", period: "2025", values: { a: 1 } };
    expect(checkRelationRows([row, row]).map((issue) => issue.check)).toEqual(["duplicates"]);
    expect(checkRelationRows([row])).toEqual([]);
  });
});

describe("relation registry", () => {
  const indicatorIds = new Set([...INDICATORS.map((indicator) => indicator.id), "population"]);

  it("lists R1–R13 once, each with known inputs", () => {
    expect(RELATIONS.map((relation) => relation.id)).toEqual(
      Array.from({ length: 13 }, (_, i) => `r${String(i + 1).padStart(2, "0")}`),
    );
    for (const relation of RELATIONS) {
      for (const id of relation.indicators) expect(indicatorIds, `${relation.id} -> ${id}`).toContain(id);
    }
  });

  it("puts relations in the themes of ALUR-KERJA.md § 5", () => {
    const byTheme = (theme: string) => RELATIONS.filter((r) => r.theme === theme).map((r) => r.id);
    expect(byTheme("pasar-kerja")).toEqual(["r02", "r12", "r13"]);
    expect(byTheme("kesejahteraan")).toEqual(["r01", "r03", "r06", "r11"]);
    expect(byTheme("daya-beli")).toEqual(["r04", "r05", "r07"]);
    expect(byTheme("ekonomi-daerah")).toEqual(["r08", "r09", "r10"]);
  });
});

describe("latestReleaseDate", () => {
  it("takes the newest last_update date", () => {
    const response = validateDataResponse(loadFixture(494), "var 494")!;
    expect(latestReleaseDate([response])).toBe("2025-05-15");
    expect(latestReleaseDate([{ ...response, last_update: "2026-01-02 08:00:00" }, response])).toBe(
      "2026-01-02",
    );
    expect(latestReleaseDate([{ ...response, last_update: null }])).toBeNull();
  });
});

describe("serializeRelation", () => {
  it("writes valid JSON with one row per line", () => {
    const file: RelationFile = {
      id: "r12",
      theme: "pasar-kerja",
      title: "Test",
      question: "Test?",
      scope: "national",
      generatedAt: "2026-12-10T00:00:00.000Z",
      latestPeriod: "2025",
      indicators: [],
      notes: [],
      rows: [{ region: "9999", period: "2025", values: { a: 1 } }],
    };
    const text = serializeRelation(file);
    expect(JSON.parse(text)).toEqual(file);
    expect(text).toContain('\n    {"region":"9999","period":"2025","values":{"a":1}}\n');
  });
});
