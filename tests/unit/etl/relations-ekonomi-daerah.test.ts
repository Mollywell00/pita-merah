// Tahap 2d: the R8, R9, and R10 build functions.

import { describe, expect, it } from "vitest";
import type { IndicatorFile, Observation, Unit } from "@/etl/lib/types.ts";
import { annualProduction, buildR08, perCapitaKg } from "@/etl/relations/r08.ts";
import { buildR09 } from "@/etl/relations/r09.ts";
import { buildR10 } from "@/etl/relations/r10.ts";

const obs = (
  period: string,
  value: number | null,
  breakdown?: Record<string, string>,
  region = "5100",
): Observation => ({
  region,
  period,
  periodType: period.length === 4 ? "year" : "month",
  value,
  ...(breakdown ? { breakdown } : {}),
});

const file = (id: string, observations: Observation[], unit: Unit = "ton"): IndicatorFile => ({
  id,
  title: id,
  unit,
  decimals: 0,
  source: { name: "BPS", bpsVar: 1 },
  fetchedAt: "2026-12-10T00:00:00.000Z",
  releasedAt: null,
  latestPeriod: null,
  observations,
});

describe("R8 Produksi Padi dan Penduduk", () => {
  it("annualProduction adds only later years from the monthly file, never its months", () => {
    const rows = annualProduction(
      [obs("2023", 100), obs("2024", 110)],
      [obs("2024", 999), obs("2025", 120), obs("2025-01", 10)],
    );
    expect(rows.map((row) => [row.period, row.value])).toEqual([
      ["2023", 100],
      ["2024", 110],
      ["2025", 120],
    ]);
  });

  it("perCapitaKg = ton × 1000 ÷ population, null when a side is missing", () => {
    const rows = perCapitaKg(
      [obs("2024", 900_000), obs("2025", 1_000_000), obs("2026", 5)],
      [obs("2024", 4_500_000), obs("2025", null)],
    );
    expect(rows.map((row) => row.value)).toEqual([200, null, null]);
  });

  it("joins production, population, and kg per person from 2018", () => {
    const { rows } = buildR08({
      rice_production_annual: file("rice_production_annual", [
        obs("2024", 900_000, { measure: "production" }),
      ]),
      rice_production_monthly: file("rice_production_monthly", [obs("2025", 1_000_000)]),
      population: file(
        "population",
        [obs("2017", 1), obs("2024", 4_500_000), obs("2025", 4_000_000)],
        "person",
      ),
    });
    expect(rows).toEqual([
      {
        region: "5100",
        period: "2024",
        values: { production: 900_000, population: 4_500_000, kg_per_capita: 200 },
      },
      {
        region: "5100",
        period: "2025",
        values: { production: 1_000_000, population: 4_000_000, kg_per_capita: 250 },
      },
    ]);
  });
});

describe("R9 Pariwisata dan Ekonomi Daerah", () => {
  it("keeps annual trips, GRDP at current prices, and hotel occupancy from 2019", () => {
    const { rows } = buildR09({
      domestic_trips: file("domestic_trips", [obs("2025", 26_000_000), obs("2025-01", 2_000_000)], "trip"),
      grdp: file(
        "grdp",
        [
          obs("2025", 324e12, { price_basis: "current" }),
          obs("2025", 200e12, { price_basis: "constant_2010" }),
          obs("2018", 100e12, { price_basis: "current" }),
        ],
        "rupiah",
      ),
      hotel_occupancy: file("hotel_occupancy", [obs("2018", 50), obs("2025", 60.77)], "percent"),
    });
    expect(rows).toEqual([
      { region: "5100", period: "2025", values: { trips: 26_000_000, grdp: 324e12, hotel_occupancy: 60.77 } },
    ]);
  });
});

describe("R10 Kemakmuran antar Provinsi", () => {
  it("keeps GRDP per capita at current prices", () => {
    const { rows } = buildR10({
      grdp_per_capita: file(
        "grdp_per_capita",
        [obs("2025", 72_700_000, { price_basis: "current" })],
        "rupiah",
      ),
    });
    expect(rows).toEqual([{ region: "5100", period: "2025", values: { grdp_per_capita: 72_700_000 } }]);
  });
});
