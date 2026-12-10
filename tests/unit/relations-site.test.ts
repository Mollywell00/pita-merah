// Tahap 2a: website helpers for relation cards (periods, answers, CSV, themes) and the relation files.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { RELATIONS } from "@/etl/relations/registry.ts";
import { answerR02, answerR12, answerR13 } from "@/lib/answers.ts";
import { RelationFileSchema } from "@/lib/data-schema.ts";
import { educationLabel } from "@/lib/labels.ts";
import { periodsWithData, resolvePeriod } from "@/lib/periods.ts";
import { relationCsv } from "@/lib/relation-csv.ts";
import { THEMES, findTheme } from "@/lib/themes.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const RELATIONS_DIR = resolve(ROOT, "data/processed/relations");
const CAUSAL_WORDS = /menyebabkan|karena|akibat|mengakibatkan/i;

describe("resolvePeriod", () => {
  const periods = ["2024-02", "2024-08", "2025-02", "2025-08", "2026-02"];

  it("takes the latest period overall when no year is chosen", () => {
    expect(resolvePeriod(periods, null)).toBe("2026-02");
  });

  it("takes the latest period inside the chosen year", () => {
    expect(resolvePeriod(periods, "2025")).toBe("2025-08");
    expect(resolvePeriod(["2025"], "2025")).toBe("2025");
  });

  it("gives null when the year has no data", () => {
    expect(resolvePeriod(periods, "2019")).toBeNull();
    expect(resolvePeriod([], null)).toBeNull();
  });

  it("periodsWithData skips null values", () => {
    const rows = [
      { period: "2025", values: { a: 1 } },
      { period: "2024", values: { a: null } },
      { period: "2023", values: { a: 2 } },
      { period: "2023", values: { a: 3 } },
    ];
    expect(periodsWithData(rows, "a")).toEqual(["2023", "2025"]);
  });
});

describe("answer sentences", () => {
  it("R2 names the highest and lowest rate", () => {
    const text = answerR02(
      [
        { education: "senior_high_vocational", value: 8.0 },
        { education: "university", value: 5.25 },
        { education: "primary_or_less", value: 2.3 },
        { education: "diploma", value: null },
      ],
      "2025",
    );
    expect(text).toBe(
      "Pada 2025, tingkat pengangguran terbuka tertinggi ada pada lulusan SMK: 8,00%. " +
        "Terendah pada lulusan SD ke bawah: 2,30%.",
    );
  });

  it("R12 compares university and primary school wages", () => {
    const text = answerR12(
      [
        { education: "primary", value: 2_000_000 },
        { education: "university", value: 5_000_000 },
      ],
      "2025-08",
    );
    expect(text).toContain("Rp5 jt");
    expect(text).toContain("2,5 kali upah lulusan SD");
  });

  it("R12 and R2 say the data is incomplete instead of guessing", () => {
    expect(answerR12([{ education: "university", value: 5 }], "2025-08")).toContain("belum lengkap");
    expect(answerR02([{ education: "university", value: 5 }], "2025")).toContain("belum lengkap");
  });

  it("R13 adds the selected province and the TPAK", () => {
    const text = answerR13({
      dependencyYear: "2025",
      nationalDependency: 44,
      region: "3200",
      regionDependency: 43.38,
      lfprPeriod: "2025-08",
      nationalLfpr: 70.5,
    });
    expect(text).toContain("sekitar 44 penduduk usia anak dan lanjut usia");
    expect(text).toContain("Di Jawa Barat, angkanya 43,38.");
    expect(text).toContain("70,5%");
  });

  it("never claims a cause", () => {
    const texts = [
      answerR02(
        [
          { education: "university", value: 5 },
          { education: "primary", value: 2 },
        ],
        "2025",
      ),
      answerR12(
        [
          { education: "university", value: 5 },
          { education: "primary", value: 2 },
        ],
        "2025",
      ),
      answerR13({
        dependencyYear: "2025",
        nationalDependency: 44,
        region: null,
        regionDependency: null,
        lfprPeriod: null,
        nationalLfpr: null,
      }),
    ];
    for (const text of texts) expect(text).not.toMatch(CAUSAL_WORDS);
  });
});

describe("relationCsv", () => {
  it("writes Indonesian headers, labels, region names, and null for missing values", () => {
    const csv = relationCsv(
      [
        { region: "9999", period: "2025", breakdown: { education: "university" }, values: { wage: 5 } },
        { region: "3200", period: "2025", values: { wage: null } },
      ],
      {
        breakdowns: { education: { header: "pendidikan", label: educationLabel } },
        values: { wage: "upah" },
      },
    );
    expect(csv.header).toEqual(["kode_wilayah", "wilayah", "periode", "pendidikan", "upah"]);
    expect(csv.rows).toEqual([
      ["9999", "Indonesia", "2025", "Universitas", 5],
      ["3200", "Jawa Barat", "2025", null, null],
    ]);
  });
});

describe("themes", () => {
  it("cover each relation exactly once, in the registry's theme", () => {
    const ids = THEMES.flatMap((theme) => theme.relations);
    expect([...ids].sort()).toEqual(RELATIONS.map((relation) => relation.id));
    for (const theme of THEMES) {
      for (const id of theme.relations) {
        expect(RELATIONS.find((relation) => relation.id === id)?.theme).toBe(theme.slug);
      }
    }
    expect(findTheme("pasar-kerja")?.relations).toEqual(["r02", "r12", "r13"]);
    expect(findTheme("tidak-ada")).toBeUndefined();
  });

  // docs/*.md is not in git, so this check runs only where the docs exist.
  it.skipIf(!existsSync(resolve(ROOT, "docs/RELASI.md")))(
    "registry titles and questions match docs/RELASI.md",
    () => {
      const doc = readFileSync(resolve(ROOT, "docs/RELASI.md"), "utf8");
      for (const relation of RELATIONS) {
        const number = Number(relation.id.slice(1));
        const line = doc.split("\n").find((row) => row.startsWith(`| R${number} |`));
        expect(line, relation.id).toBeDefined();
        const cells = line!.split("|").map((cell) => cell.trim());
        expect(cells[3], `${relation.id} title`).toBe(relation.title);
        expect(cells[4], `${relation.id} question`).toBe(relation.question);
      }
    },
  );
});

describe("data/processed/relations", () => {
  const files = existsSync(RELATIONS_DIR)
    ? readdirSync(RELATIONS_DIR).filter((n) => n.endsWith(".json"))
    : [];

  it("has the files of all 13 relations", () => {
    expect(files).toEqual(
      expect.arrayContaining([
        "r01.json",
        "r02.json",
        "r03.json",
        "r04.json",
        "r05.json",
        "r06.json",
        "r07.json",
        "r08.json",
        "r09.json",
        "r10.json",
        "r11.json",
        "r12.json",
        "r13.json",
      ]),
    );
  });

  it.each(files)("%s matches the schema and the registry", (name) => {
    const relation = RelationFileSchema.parse(JSON.parse(readFileSync(resolve(RELATIONS_DIR, name), "utf8")));
    const definition = RELATIONS.find((item) => item.id === relation.id)!;
    expect(`${relation.id}.json`).toBe(name);
    expect(relation.question).toBe(definition.question);
    expect(relation.title).toBe(definition.title);
    expect(relation.rows.length).toBeGreaterThan(0);
  });
});
