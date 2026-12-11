// Tahap 4: the indicator catalog behind /kalender and /metodologi (4a), the dashboard story (4b), the landing page (4c), and the design system (4d).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NATIONAL_CODE } from "@/etl/config/regions";
import { RELATIONS } from "@/etl/relations/registry";
import { buildStory, educationExtremes, stepRelations, themePreviews } from "@/lib/dashboard-story";
import { getIndicatorCatalog, getMeta, getRelation } from "@/lib/data";
import { TOKEN_GROUPS, readBlock, tokenGroups } from "@/lib/design-tokens";
import { showsGlobalFilters, themeHref } from "@/lib/filters";
import { type CatalogInput, buildCatalog, cadenceOf, relationLabels } from "@/lib/indicator-catalog";
import { PLACEHOLDERS, SITE_CREATOR, SOURCE_CODE_URL } from "@/lib/site";
import { THEMES } from "@/lib/themes";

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

describe("dashboard story (Tahap 4b)", () => {
  const facts = (region: string, year: string | null) =>
    new Map(
      buildStory(getRelation, region, year).flatMap((step) => step.facts.map((fact) => [fact.id, fact])),
    );

  it("has 5 steps from school to kitchen, with the planned relations", () => {
    const steps = buildStory(getRelation, NATIONAL_CODE, null);
    expect(steps.map((step) => step.title)).toEqual(["Sekolah", "Kerja", "Upah", "Harga", "Dapur"]);
    expect(steps.map(stepRelations)).toEqual([["r01", "r12"], ["r03", "r02"], ["r04"], ["r07"], ["r05"]]);
  });

  it("every fact has a period, unit label, and source on the national view", () => {
    for (const fact of facts(NATIONAL_CODE, null).values()) {
      expect(fact.period, fact.id).not.toBeNull();
      expect(fact.value, fact.id).not.toBeNull();
      expect(fact.unitLabel, fact.id).not.toBe("");
      expect(fact.indicators.length, fact.id).toBeGreaterThan(0);
      expect(fact.national, fact.id).toBeNull();
    }
  });

  it("a province shows its own value next to Indonesia; national-only facts stay national", () => {
    const province = facts("3200", null);
    const national = facts(NATIONAL_CODE, null);
    const wage = province.get("r04-wage")!;
    expect(wage.value).not.toBe(national.get("r04-wage")!.value);
    expect(wage.national).toBe(national.get("r04-wage")!.value);
    expect(province.get("r07-rice_price")).toEqual(national.get("r07-rice_price"));
    expect(province.get("r12-wage-high")!.scope).toBe("national");
  });

  it("names the highest and lowest education group from the data", () => {
    const relation = getRelation("r12");
    const [high, low] = educationExtremes(relation, { key: "wage", unit: "rupiah", decimals: 0 }, null, {
      high: "Tinggi",
      low: "Rendah",
      unitLabel: "rupiah",
      indicators: [],
    });
    const values = relation.rows
      .filter((row) => row.period === high.period && row.breakdown?.education !== "average")
      .map((row) => row.values.wage)
      .filter((value): value is number => value !== null);
    expect(high.value).toBe(Math.max(...values));
    expect(low.value).toBe(Math.min(...values));
    expect(high.group).not.toBe(low.group);
  });

  it("a year without data gives null period and value, never 0", () => {
    const rice = facts(NATIONAL_CODE, "2015").get("r07-rice_price")!;
    expect(rice.period).toBeNull();
    expect(rice.value).toBeNull();
    expect(rice.periods.length).toBeGreaterThan(0);
  });

  it("a province without data keeps the national value for reference", () => {
    const schooling = facts("9600", "2022").get("r01-schooling")!;
    expect(schooling.period).toBe("2022");
    expect(schooling.value).toBeNull();
    expect(schooling.national).not.toBeNull();
  });

  it("theme links carry the province and year", () => {
    expect(themeHref("daya-beli", "3200", "2025", "r04")).toBe(
      "/tema/daya-beli?provinsi=3200&periode=2025#r04",
    );
    expect(themeHref("daya-beli", NATIONAL_CODE, null)).toBe("/tema/daya-beli");
  });
});

describe("landing page (Tahap 4c)", () => {
  it("previews one national number per theme, with period and source", () => {
    const previews = themePreviews(getRelation);
    expect(Object.keys(previews).sort()).toEqual(THEMES.map((theme) => theme.slug).sort());
    for (const theme of THEMES) {
      const fact = previews[theme.slug];
      expect(THEMES.find((item) => item.relations.includes(fact.relation))?.slug, fact.id).toBe(theme.slug);
      expect(fact.value, fact.id).not.toBeNull();
      expect(fact.period, fact.id).not.toBeNull();
      expect(fact.indicators.length, fact.id).toBeGreaterThan(0);
    }
  });

  it("creator details are filled in, with absolute links and bracketed placeholders", () => {
    expect(SITE_CREATOR).toEqual({
      name: "Fahnur Qoirul Anwar",
      role: "Frontend Developer · Visualisasi Data",
      email: "fahnurqoirul15@gmail.com",
      portfolioUrl: "https://portofolio-frontend-six.vercel.app",
    });
    // A link without a scheme would resolve relative to this site.
    expect(SITE_CREATOR.portfolioUrl).toMatch(/^https:\/\//);
    expect(SOURCE_CODE_URL).toBe("https://github.com/Mollywell00/pita-merah");
    for (const text of Object.values(PLACEHOLDERS)) expect(text).toMatch(/^\[.+\]$/);
  });
});

describe("design tokens (Tahap 4d)", () => {
  const css = readFileSync(join(process.cwd(), "app", "globals.css"), "utf8");

  it("reads custom properties of one block, without comments", () => {
    const sample =
      ":root {\n  /* note: --fake: 1; */\n  --a: #fff;\n  --b-c: rgba(0, 0, 0, 0.1);\n}\n.dark { --a: #000; }";
    expect(readBlock(sample, ":root")).toEqual({ a: "#fff", "b-c": "rgba(0, 0, 0, 0.1)" });
    expect(readBlock(sample, ".dark")).toEqual({ a: "#000" });
    expect(readBlock(sample, ".missing")).toEqual({});
  });

  it("finds every documented token in globals.css", () => {
    const groups = tokenGroups(css);
    expect(groups.map((group) => group.id)).toEqual(TOKEN_GROUPS.map((group) => group.id));
    expect(groups.flatMap((group) => group.tokens)).toHaveLength(
      TOKEN_GROUPS.reduce((sum, group) => sum + group.tokens.length, 0),
    );
  });

  it("has a selected dark value for every token except status colors", () => {
    for (const group of tokenGroups(css)) {
      for (const token of group.tokens) {
        if (group.id === "status") expect(token.dark, token.name).toBeNull();
        else expect(token.dark, token.name).not.toBeNull();
      }
    }
  });

  it("matches the palette in PERATURAN-PROYEK.md § 7.1", () => {
    const tokens = new Map(
      tokenGroups(css).flatMap((group) => group.tokens.map((token) => [token.name, token])),
    );
    expect(tokens.get("viz-1")).toMatchObject({ light: "#257de0", dark: "#338ced" });
    expect(tokens.get("viz-8")).toMatchObject({ light: "#ec4647", dark: "#eb6263" });
    expect(tokens.get("viz-surface")).toMatchObject({ light: "#ffffff", dark: "#191919" });
    expect(tokens.get("muted-foreground")).toMatchObject({ light: "#666666", dark: "#9c9c9c" });
  });
});

describe("global filters on site pages", () => {
  it("are hidden where they have no effect", () => {
    for (const path of ["/metodologi", "/kalender", "/design-system"])
      expect(showsGlobalFilters(path)).toBe(false);
    for (const path of ["/dashboard", "/tema/daya-beli", "/provinsi/3200", "/bandingkan"]) {
      expect(showsGlobalFilters(path)).toBe(true);
    }
  });
});
