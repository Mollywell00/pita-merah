// Tahap 2c: the R4, R5, and R7 build functions and the shared price helpers.

import { describe, expect, it } from "vitest";
import type { IndicatorFile, Observation, Unit } from "@/etl/lib/types.ts";
import { chainIndex, previousMonth, trailingChange } from "@/etl/relations/prices.ts";
import { buildR04, realWage } from "@/etl/relations/r04.ts";
import { buildR05, foodShare } from "@/etl/relations/r05.ts";
import { buildR07, priceIndex } from "@/etl/relations/r07.ts";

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

const file = (id: string, observations: Observation[], unit: Unit = "percent"): IndicatorFile => ({
  id,
  title: id,
  unit,
  decimals: 2,
  source: { name: "BPS", bpsVar: 1 },
  fetchedAt: "2026-12-10T00:00:00.000Z",
  releasedAt: null,
  latestPeriod: null,
  observations,
});

const FOOD = { group: "food_beverage_tobacco" };

describe("price helpers", () => {
  it("previousMonth crosses the year boundary", () => {
    expect(previousMonth("2025-03")).toBe("2025-02");
    expect(previousMonth("2025-01")).toBe("2024-12");
  });

  it("chainIndex starts at 100 on the base month and compounds later months", () => {
    const index = chainIndex(
      [obs("2023-12", 9), obs("2024-01", 5), obs("2024-02", 1), obs("2024-03", -1)],
      "2024-01",
    );
    expect(index.map((row) => [row.period, row.value])).toEqual([
      ["2024-01", 100],
      ["2024-02", 101],
      ["2024-03", 99.99],
    ]);
  });

  it("chainIndex breaks at a null or missing month and never fills 0", () => {
    const withNull = chainIndex([obs("2024-01", 1), obs("2024-02", null), obs("2024-03", 1)], "2024-01");
    expect(withNull.map((row) => row.value)).toEqual([100, null, null]);
    const withGap = chainIndex([obs("2024-01", 1), obs("2024-03", 1)], "2024-01");
    expect(withGap.map((row) => row.value)).toEqual([100, null]);
  });

  it("chainIndex keeps regions apart", () => {
    const index = chainIndex(
      [
        obs("2024-01", 0, undefined, "9999"),
        obs("2024-02", 2, undefined, "9999"),
        obs("2024-01", 0),
        obs("2024-02", 3),
      ],
      "2024-01",
    );
    expect(index.find((row) => row.region === "9999" && row.period === "2024-02")?.value).toBe(102);
    expect(index.find((row) => row.region === "5100" && row.period === "2024-02")?.value).toBe(103);
  });

  it("trailingChange compounds the 12 months up to the period, or is null", () => {
    const months = Array.from({ length: 12 }, (_, i) => obs(`2024-${String(i + 1).padStart(2, "0")}`, 1));
    expect(trailingChange(months, "5100", "2024-12")).toBe(12.68);
    expect(trailingChange(months, "5100", "2025-01")).toBeNull(); // January 2025 is missing
    expect(trailingChange(months, "5100", "2024-06")).toBeNull(); // only 6 months available
    expect(trailingChange(months, "9999", "2024-12")).toBeNull(); // other region
  });
});

describe("R4 Upah dan Harga", () => {
  it("realWage divides by the CPI of the same month and rounds to rupiah", () => {
    const real = realWage(
      [obs("2024-02", 3_000_000), obs("2024-08", 3_100_000), obs("2025-02", null)],
      [obs("2024-02", 105.58), obs("2025-02", 105.48)],
    );
    expect(real.map((row) => row.value)).toEqual([2_841_447, null, null]);
  });

  it("keeps the total occupation from 2024 and joins the CPI of the wage months", () => {
    const { rows } = buildR04({
      avg_wage: file(
        "avg_wage",
        [
          obs("2016-02", 2_000_000, { occupation: "total" }),
          obs("2024-02", 3_000_000, { occupation: "total" }),
          obs("2024-02", 9_999_999, { occupation: "manager" }),
        ],
        "rupiah",
      ),
      cpi: file("cpi", [obs("2024-01", 105), obs("2024-02", 100)], "index"),
    });
    expect(rows).toEqual([
      { region: "5100", period: "2024-02", values: { wage: 3_000_000, cpi: 100, real_wage: 3_000_000 } },
    ]);
  });
});

describe("R5 Daya Beli Rumah Tangga", () => {
  it("foodShare adds both lines and keeps null when a part is null", () => {
    const { total, share } = foodShare(
      [obs("2025-03", 450_000), obs("2025-09", 460_000), obs("2026-03", 470_000)],
      [obs("2025-03", 150_000), obs("2025-09", null)],
    );
    expect(total.map((row) => row.value)).toEqual([600_000, null]);
    expect(share.map((row) => row.value)).toEqual([75, null]);
  });

  it("adds the 12-month food inflation that ends in the poverty line month", () => {
    const mtm = Array.from({ length: 15 }, (_, i) => {
      const month = i + 1;
      const period = month <= 12 ? `2024-${String(month).padStart(2, "0")}` : `2025-0${month - 12}`;
      return obs(period, 0.5, FOOD);
    });
    const { rows } = buildR05({
      poverty_line_food: file(
        "poverty_line_food",
        [obs("2024-03", 440_000, { area: "total" }), obs("2025-03", 450_000, { area: "total" })],
        "rupiah",
      ),
      poverty_line_nonfood: file(
        "poverty_line_nonfood",
        [obs("2024-03", 160_000, { area: "total" }), obs("2025-03", 150_000, { area: "total" })],
        "rupiah",
      ),
      food_inflation_mtm: file("food_inflation_mtm", mtm),
    });
    expect(rows.map((row) => [row.period, row.values.food_share, row.values.food_inflation_12m])).toEqual([
      ["2024-03", 73.33, null],
      ["2025-03", 75, 6.17],
    ]);
  });
});

describe("R7 Dampak Harga Pangan", () => {
  it("priceIndex divides by the first month", () => {
    expect(
      priceIndex([obs("2024-02", 13_500), obs("2024-01", 13_000), obs("2024-03", null)]).map(
        (row) => row.value,
      ),
    ).toEqual([100, 103.85, null]);
  });

  it("uses medium rice (national) and limits the food index to the rice window", () => {
    const rice = [
      obs("2024-01", 13_000, { quality: "medium" }, "9999"),
      obs("2024-02", 13_260, { quality: "medium" }, "9999"),
      obs("2024-02", 15_000, { quality: "premium" }, "9999"),
    ];
    const mtm = [
      obs("2024-01", 0.4, FOOD, "9999"),
      obs("2024-02", 1, FOOD, "9999"),
      obs("2024-03", 2, FOOD, "9999"),
      obs("2024-01", 0.1, FOOD),
      obs("2024-02", 3, FOOD),
    ];
    const { rows } = buildR07({
      rice_price_mill: file("rice_price_mill", rice, "rupiah_per_kg"),
      food_inflation_mtm: file("food_inflation_mtm", mtm),
    });
    expect(rows).toEqual([
      { region: "5100", period: "2024-01", values: { rice_price: null, rice_index: null, food_index: 100 } },
      { region: "9999", period: "2024-01", values: { rice_price: 13_000, rice_index: 100, food_index: 100 } },
      { region: "5100", period: "2024-02", values: { rice_price: null, rice_index: null, food_index: 103 } },
      { region: "9999", period: "2024-02", values: { rice_price: 13_260, rice_index: 102, food_index: 101 } },
    ]);
  });

  it("returns no rows without rice data", () => {
    const { rows } = buildR07({
      rice_price_mill: file("rice_price_mill", []),
      food_inflation_mtm: file("food_inflation_mtm", [obs("2024-01", 1, FOOD)]),
    });
    expect(rows).toEqual([]);
  });
});
