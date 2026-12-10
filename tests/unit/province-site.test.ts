// Tahap 3: route-aware filters, compare params, and the headline numbers of the province pages.

import { describe, expect, it } from "vitest";
import { PROVINCES } from "@/etl/config/regions";
import { answerR10 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import {
  compareHref,
  filterHref,
  navQuery,
  provinceFromPath,
  readComparePair,
  showsRegionFilter,
} from "@/lib/filters";
import {
  HEADLINES,
  NATIONAL_ONLY_RELATIONS,
  compareSentence,
  compareValues,
  headlinesOf,
  measureHeadline,
  readProvince,
} from "@/lib/province-profile";
import { THEMES } from "@/lib/themes";

const reader = (query: string) => {
  const params = new URLSearchParams(query);
  return { get: (name: string) => params.get(name) };
};

describe("route-aware filters", () => {
  it("reads the province of a province page only", () => {
    expect(provinceFromPath("/provinsi/3200")).toBe("3200");
    expect(provinceFromPath("/provinsi/9999")).toBeNull();
    expect(provinceFromPath("/provinsi/1234")).toBeNull();
    expect(provinceFromPath("/provinsi")).toBeNull();
    expect(provinceFromPath("/tema/daya-beli")).toBeNull();
  });

  it("opens another province page, or the dashboard for national, and keeps the period", () => {
    expect(filterHref("/provinsi/3200", "periode=2024", { region: "5100", year: "2024" })).toBe(
      "/provinsi/5100?periode=2024",
    );
    expect(filterHref("/provinsi/3200", "", { region: "9999", year: null })).toBe("/dashboard");
    expect(filterHref("/provinsi/3200", "", { region: "3200", year: "2023" })).toBe(
      "/provinsi/3200?periode=2023",
    );
  });

  it("keeps the filters in the query on other pages", () => {
    expect(filterHref("/tema/daya-beli", "", { region: "5100", year: null })).toBe(
      "/tema/daya-beli?provinsi=5100",
    );
    expect(filterHref("/bandingkan", "a=3200&b=5100", { region: "9999", year: "2024" })).toBe(
      "/bandingkan?a=3200&b=5100&periode=2024",
    );
  });

  it("hides the province filter on the compare page only", () => {
    expect(showsRegionFilter("/bandingkan")).toBe(false);
    expect(showsRegionFilter("/provinsi/3200")).toBe(true);
  });

  it("carries the province of a province page into navigation links", () => {
    expect(navQuery("/provinsi/3200", "periode=2024")).toBe("?periode=2024&provinsi=3200");
    expect(navQuery("/tema/daya-beli", "provinsi=5100&x=1")).toBe("?provinsi=5100");
    expect(navQuery("/dashboard", "")).toBe("");
  });
});

describe("compare params", () => {
  it("accepts province codes only", () => {
    expect(readComparePair(reader("a=3200&b=5100"))).toEqual({ a: "3200", b: "5100" });
    expect(readComparePair(reader("a=9999&b=abc"))).toEqual({ a: null, b: null });
  });

  it("writes the pair and keeps the period", () => {
    expect(compareHref("periode=2024", { a: "3200", b: "5100" })).toBe(
      "/bandingkan?periode=2024&a=3200&b=5100",
    );
    expect(compareHref("a=3200&b=5100", { a: "5100", b: "3200" })).toBe("/bandingkan?a=5100&b=3200");
    expect(compareHref("a=3200", { a: null, b: null })).toBe("/bandingkan");
  });
});

describe("headlines", () => {
  it("cover every relation with province data, and none of the national-only ones", () => {
    const relations = THEMES.flatMap((theme) => theme.relations);
    for (const id of relations) {
      expect(headlinesOf(id).length > 0, id).toBe(!NATIONAL_ONLY_RELATIONS.includes(id));
    }
    expect(new Set(HEADLINES.map((item) => item.id)).size).toBe(HEADLINES.length);
  });

  it("point at value keys with province data in the relation files", () => {
    for (const item of HEADLINES) {
      const measure = measureHeadline(getRelation(item.relation), item, null);
      expect(measure.period, item.id).not.toBeNull();
      expect(measure.provinces.length, item.id).toBeGreaterThanOrEqual(30);
      expect(measure.unitLabel, item.id).not.toContain("{base}");
    }
  });

  it("national-only relations have no province rows", () => {
    for (const id of NATIONAL_ONLY_RELATIONS) {
      const rows = getRelation(id).rows.filter((row) =>
        PROVINCES.some((province) => province.code === row.region),
      );
      expect(rows, id).toHaveLength(0);
    }
  });
});

describe("measureHeadline and readProvince", () => {
  const relation = getRelation("r10");
  const item = headlinesOf("r10")[0];

  it("uses the latest year by default and a chosen year when it has data", () => {
    const latest = measureHeadline(relation, item, null);
    expect(latest.provinces).toHaveLength(38);
    expect(latest.national).not.toBeNull();
    const older = measureHeadline(relation, item, "2016");
    expect(older.period).toBe("2016");
    expect(measureHeadline(relation, item, "2009").period).toBeNull();
  });

  it("gives the same rank as the R10 answer sentence", () => {
    const measure = measureHeadline(relation, item, null);
    const reading = readProvince(measure, "5100");
    const answer = answerR10({
      year: measure.period!,
      provinces: measure.provinces,
      national: measure.national,
      selected: "5100",
      selectedName: "Bali",
    });
    expect(answer).toContain(`peringkat ${reading.rank} dari ${reading.count} provinsi`);
  });

  it("returns no rank for a province without a value", () => {
    const measure = measureHeadline(relation, item, "2016");
    expect(readProvince(measure, "9700")).toEqual({
      value: null,
      rank: null,
      count: measure.provinces.length,
    });
  });

  it("fills the base period into the R7 index unit", () => {
    const r07 = headlinesOf("r07")[0];
    expect(measureHeadline(getRelation("r07"), r07, null).unitLabel).toMatch(/^indeks \w{3} \d{4} = 100$/);
  });

  it("rejects a headline of another relation", () => {
    expect(() => measureHeadline(relation, headlinesOf("r01")[0], null)).toThrow();
  });
});

describe("comparison", () => {
  it("compares at the displayed precision", () => {
    expect(compareValues(1.234, 1.231, 2)).toBe("equal");
    expect(compareValues(1.24, 1.23, 2)).toBe("higher");
    expect(compareValues(-0.5, 0.1, 2)).toBe("lower");
    expect(compareValues(null, 1, 2)).toBeNull();
  });

  it("describes position only", () => {
    const a = { name: "Jawa Barat", value: 6.54 };
    const b = { name: "Bali", value: 3.44 };
    expect(compareSentence(a, b, 2)).toBe("Jawa Barat lebih tinggi daripada Bali.");
    expect(compareSentence(b, a, 2)).toBe("Bali lebih rendah daripada Jawa Barat.");
    expect(compareSentence(a, { ...b, value: 6.54 }, 2)).toBe("Jawa Barat dan Bali sama.");
    expect(compareSentence(a, { ...b, value: null }, 2)).toBe(
      "Belum dapat dibandingkan: data Bali tidak tersedia.",
    );
  });
});
