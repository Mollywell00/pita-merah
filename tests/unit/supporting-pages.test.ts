// Tahap 4a: the indicator catalog behind /kalender and /metodologi.

import { describe, expect, it } from "vitest";
import { RELATIONS } from "@/etl/relations/registry";
import { getIndicatorCatalog, getMeta } from "@/lib/data";
import { type CatalogInput, buildCatalog, cadenceOf, relationLabels } from "@/lib/indicator-catalog";

describe("cadenceOf", () => {
  it("names monthly, yearly, and survey-round series", () => {
    const months = Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, "0")}`);
    expect(cadenceOf(months)).toBe("Bulanan");
    expect(cadenceOf(["2023", "2024", "2025"])).toBe("Tahunan");
    expect(cadenceOf(["2024-02", "2024-08", "2025-02", "2025-08"])).toBe("Februari dan Agustus");
    expect(cadenceOf(["2023-03", "2024-03", "2025-03"])).toBe("Tahunan (Maret)");
    expect(cadenceOf(["2024-Q1", "2024-Q2"])).toBe("Triwulanan");
    expect(cadenceOf(["2024-S1", "2024-S2"])).toBe("Semesteran");
    expect(cadenceOf([])).toBe("—");
  });

  it("joins three or more months with commas", () => {
    expect(cadenceOf(["2025-03", "2025-06", "2025-09"])).toBe("Maret, Juni, dan September");
  });

  it("reads only the last 3 years, so an old rhythm does not count", () => {
    // Monthly up to 2015, then only March: the cadence is the recent one.
    const old = Array.from({ length: 12 }, (_, i) => `2015-${String(i + 1).padStart(2, "0")}`);
    expect(cadenceOf([...old, "2023-03", "2024-03", "2025-03"])).toBe("Tahunan (Maret)");
  });
});

describe("buildCatalog", () => {
  const input = (id: string, releasedAt: string | null, title = id): CatalogInput => ({
    id,
    title,
    bpsVar: 1,
    latestPeriod: "2025",
    releasedAt,
    fetchedAt: "2026-01-01T00:00:00.000Z",
  });

  it("sorts by newest BPS update, then title, with no date last", () => {
    const rows = buildCatalog(
      [
        input("a", "2025-01-01"),
        input("b", null),
        input("c", "2025-06-01"),
        input("d", "2025-06-01", "Ahad"),
      ],
      () => ["2025"],
      [],
    );
    expect(rows.map((row) => row.id)).toEqual(["d", "c", "a", "b"]);
  });

  it("lists the relations that read each indicator", () => {
    const rows = buildCatalog([input("wage", "2025-01-01")], () => ["2025-02", "2025-08"], [
      { id: "r04", indicators: ["wage", "cpi"] },
      { id: "r05", indicators: ["cpi"] },
      { id: "r12", indicators: ["wage"] },
    ]);
    expect(rows[0].relations).toEqual(["r04", "r12"]);
    expect(rows[0].cadence).toBe("Februari dan Agustus");
    expect(relationLabels(rows[0].relations)).toBe("R4, R12");
  });
});

describe("getIndicatorCatalog (real data)", () => {
  const catalog = getIndicatorCatalog();

  it("has one row per indicator in meta.json", () => {
    expect(catalog).toHaveLength(getMeta().indicators.length);
  });

  it("links every indicator a relation reads", () => {
    for (const relation of RELATIONS) {
      for (const id of relation.indicators) {
        expect(catalog.find((row) => row.id === id)?.relations, `${relation.id} → ${id}`).toContain(
          relation.id,
        );
      }
    }
  });

  it("knows the cadence of the main series", () => {
    const cadence = (id: string) => catalog.find((row) => row.id === id)?.cadence;
    expect(cadence("poverty_rate")).toBe("Maret dan September");
    expect(cadence("cpi")).toBe("Bulanan");
    expect(cadence("avg_wage")).toBe("Februari dan Agustus");
    expect(cadence("grdp")).toBe("Tahunan");
  });
});
