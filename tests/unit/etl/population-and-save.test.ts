import { describe, expect, it } from "vitest";
import { derivePopulation } from "@/etl/derived/population.ts";
import type { IndicatorFile, Observation } from "@/etl/lib/types.ts";
import { serializeIndicator } from "@/etl/steps/save.ts";

describe("derivePopulation", () => {
  const grdp: Observation[] = [
    {
      region: "1100",
      period: "2025",
      periodType: "year",
      breakdown: { price_basis: "current" },
      value: 5e14,
    },
    {
      region: "1100",
      period: "2025",
      periodType: "year",
      breakdown: { price_basis: "constant_2010" },
      value: 1,
    },
    {
      region: "1200",
      period: "2025",
      periodType: "year",
      breakdown: { price_basis: "current" },
      value: 1e15,
    },
  ];
  const perCapita: Observation[] = [
    { region: "1100", period: "2025", periodType: "year", breakdown: { price_basis: "current" }, value: 1e8 },
    {
      region: "1200",
      period: "2025",
      periodType: "year",
      breakdown: { price_basis: "current" },
      value: null,
    },
  ];

  it("divides GRDP by GRDP per capita at current prices", () => {
    expect(derivePopulation(grdp, perCapita)).toEqual([
      { region: "1100", period: "2025", periodType: "year", value: 5_000_000 },
      { region: "1200", period: "2025", periodType: "year", value: null },
    ]);
  });
});

describe("serializeIndicator", () => {
  it("writes valid JSON with one observation per line", () => {
    const file: IndicatorFile = {
      id: "test",
      title: "Test",
      unit: "percent",
      decimals: 2,
      source: { name: "BPS", bpsVar: 1 },
      fetchedAt: "2026-12-10T00:00:00.000Z",
      releasedAt: "2026-11-01",
      latestPeriod: "2025",
      observations: [
        { region: "1100", period: "2025", periodType: "year", value: 1.5 },
        { region: "1200", period: "2025", periodType: "year", value: null },
      ],
    };
    const text = serializeIndicator(file);
    expect(JSON.parse(text)).toEqual(file);
    expect(text).toContain('\n    {"region":"1200","period":"2025","periodType":"year","value":null}\n');
  });
});
