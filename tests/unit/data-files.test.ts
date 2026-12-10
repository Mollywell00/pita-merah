// Guards the contract between the ETL and the website: every committed file must match its schema.

import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { IndicatorFileSchema, MetaSchema } from "@/lib/data-schema.ts";

const PROCESSED_DIR = resolve(import.meta.dirname, "../../data/processed");
const indicatorFiles = readdirSync(resolve(PROCESSED_DIR, "indicators")).filter((name) =>
  name.endsWith(".json"),
);

function read(path: string): unknown {
  return JSON.parse(readFileSync(resolve(PROCESSED_DIR, path), "utf8"));
}

describe("data/processed", () => {
  it.each(indicatorFiles)("indicators/%s matches the schema", (name) => {
    const file = IndicatorFileSchema.parse(read(`indicators/${name}`));
    expect(`${file.id}.json`).toBe(name);
  });

  it("meta.json lists every indicator file", () => {
    const meta = MetaSchema.parse(read("meta.json"));
    expect(meta.indicators.map((entry) => `${entry.id}.json`).sort()).toEqual([...indicatorFiles].sort());
  });
});
