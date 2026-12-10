// Tahap 2a: the R2, R12, and R13 build functions.

import { describe, expect, it } from "vitest";
import type { IndicatorFile, Observation } from "@/etl/lib/types.ts";
import { R02_GROUPS, buildR02, groupAugustCounts } from "@/etl/relations/r02.ts";
import { buildR12 } from "@/etl/relations/r12.ts";
import { buildR13 } from "@/etl/relations/r13.ts";

const obs = (
  period: string,
  value: number | null,
  breakdown?: Record<string, string>,
  region = "9999",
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

describe("groupAugustCounts (R2)", () => {
  const allParts = (value: number | null) =>
    Object.values(R02_GROUPS)
      .flat()
      .map((education) => obs("2025-08", value, { education }));

  it("sums the detailed levels into 6 groups, August only", () => {
    const rows = [...allParts(10), obs("2025-02", 999, { education: "primary" })];
    const grouped = groupAugustCounts(rows);
    expect(grouped).toHaveLength(6);
    expect(grouped.find((row) => row.breakdown?.education === "primary_or_less")).toMatchObject({
      period: "2025",
      value: 30,
    });
    expect(grouped.find((row) => row.breakdown?.education === "university")?.value).toBe(10);
  });

  it("gives null, not a partial sum, when a part is missing or null", () => {
    const rows = allParts(10).map((row) =>
      row.breakdown?.education === "no_school" ? { ...row, value: null } : row,
    );
    const withoutPart = allParts(10).filter((row) => row.breakdown?.education !== "primary_incomplete");
    for (const input of [rows, withoutPart]) {
      const group = groupAugustCounts(input).find((row) => row.breakdown?.education === "primary_or_less");
      expect(group?.value).toBeNull();
    }
  });
});

describe("buildR02", () => {
  it("joins the annual rate with the August count of the same year", () => {
    const { rows, notes } = buildR02({
      unemployment_rate_by_education: file("unemployment_rate_by_education", [
        obs("2025", 5.1, { education: "university" }),
      ]),
      unemployed_by_education: file("unemployed_by_education", [
        obs("2025-08", 900, { education: "university" }),
      ]),
    });
    const university = rows.find((row) => row.breakdown?.education === "university");
    expect(university).toMatchObject({ period: "2025", values: { rate: 5.1, unemployed: 900 } });
    expect(notes.length).toBeGreaterThan(0);
  });
});

describe("buildR12", () => {
  it("keeps occupation total from 2024 on", () => {
    const { rows } = buildR12({
      avg_wage_by_education: file("avg_wage_by_education", [
        obs("2016-08", 2_000_000, { education: "university", occupation: "total" }),
        obs("2024-08", 4_000_000, { education: "university", occupation: "total" }),
        obs("2024-08", 3_000_000, { education: "university", occupation: "clerk" }),
      ]),
    });
    expect(rows).toEqual([
      {
        region: "9999",
        period: "2024-08",
        breakdown: { education: "university" },
        values: { wage: 4_000_000 },
      },
    ]);
  });
});

describe("buildR13", () => {
  it("keeps male/female pyramid rows and drops the total age group", () => {
    const { rows } = buildR13({
      population_by_age: file("population_by_age", [
        obs("2025", 100, { age_group: "0-4", sex: "male" }),
        obs("2025", 90, { age_group: "0-4", sex: "female" }),
        obs("2025", 190, { age_group: "0-4", sex: "total" }),
        obs("2025", 5000, { age_group: "total", sex: "male" }),
      ]),
      dependency_ratio: file("dependency_ratio", [obs("2025", 44.2, undefined, "3200")]),
      labor_force_participation: file("labor_force_participation", [obs("2025-08", 66.1, undefined, "3200")]),
    });
    const pyramid = rows.filter((row) => row.values.population != null);
    expect(pyramid.map((row) => row.breakdown?.sex).sort()).toEqual(["female", "male"]);
    expect(rows.find((row) => row.region === "3200" && row.period === "2025")?.values).toEqual({
      population: null,
      dependency_ratio: 44.2,
      lfpr: null,
    });
    expect(rows.find((row) => row.period === "2025-08")?.values.lfpr).toBe(66.1);
  });
});
