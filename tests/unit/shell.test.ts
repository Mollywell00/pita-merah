import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { FIRST_FILTER_YEAR, type Meta, MetaSchema, filterYears } from "@/lib/data-schema.ts";
import { DEFAULT_FILTERS, filterQuery, readFilters, writeFilters } from "@/lib/filters.ts";
import { NAV_SECTIONS, isActivePath } from "@/lib/navigation.ts";

const YEARS = ["2026", "2025", "2024"];

describe("readFilters", () => {
  it("reads valid params", () => {
    const params = new URLSearchParams("provinsi=3200&periode=2025");
    expect(readFilters(params, YEARS)).toEqual({ region: "3200", year: "2025" });
  });

  it("falls back to the defaults on invalid or missing params", () => {
    expect(readFilters(new URLSearchParams("provinsi=1234&periode=1990"), YEARS)).toEqual(DEFAULT_FILTERS);
    expect(readFilters(new URLSearchParams(""), YEARS)).toEqual(DEFAULT_FILTERS);
  });
});

describe("writeFilters", () => {
  it("sets non-default values and keeps other params", () => {
    expect(writeFilters("view=table", { region: "3200", year: "2025" })).toBe(
      "view=table&provinsi=3200&periode=2025",
    );
  });

  it("removes params that equal the defaults", () => {
    expect(writeFilters("provinsi=3200&periode=2025", DEFAULT_FILTERS)).toBe("");
  });
});

describe("filterQuery", () => {
  it("keeps only the global filter params", () => {
    expect(filterQuery("provinsi=3200&view=table")).toBe("?provinsi=3200");
    expect(filterQuery("view=table")).toBe("");
  });
});

describe("navigation", () => {
  it("marks the page and its sub-pages as active", () => {
    expect(isActivePath("/tema/pasar-kerja", "/tema/pasar-kerja")).toBe(true);
    expect(isActivePath("/tema/pasar-kerja/r02", "/tema/pasar-kerja")).toBe(true);
    expect(isActivePath("/tema/pasar-kerjaan", "/tema/pasar-kerja")).toBe(false);
  });

  it("links the 4 themes", () => {
    const hrefs = NAV_SECTIONS.flatMap((section) => section.items.map((item) => item.href));
    expect(hrefs.filter((href) => href.startsWith("/tema/"))).toHaveLength(4);
  });
});

describe("meta.json", () => {
  it("matches the schema", () => {
    const file = resolve(import.meta.dirname, "../../data/processed/meta.json");
    expect(() => MetaSchema.parse(JSON.parse(readFileSync(file, "utf8")))).not.toThrow();
  });

  it("gives filter years from the newest year down to FIRST_FILTER_YEAR", () => {
    const meta = {
      generatedAt: "2026-12-10T00:00:00.000Z",
      indicators: [{ latestPeriod: "2026-11" }, { latestPeriod: "2024" }, { latestPeriod: null }],
    } as Meta;
    const years = filterYears(meta);
    expect(years[0]).toBe("2026");
    expect(years.at(-1)).toBe(String(FIRST_FILTER_YEAR));
  });
});
