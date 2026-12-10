// Server-side reader for data/processed/. Never import this file from a Client Component.
// Files are read with readFileSync: Next.js includes such reads in the static shell
// (node_modules/next/dist/docs/app/getting-started/caching.md, "Predictable values").

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RELATIONS } from "../etl/relations/registry.ts";
import {
  type IndicatorData,
  IndicatorFileSchema,
  type Meta,
  MetaSchema,
  type RelationData,
  RelationFileSchema,
} from "./data-schema.ts";
import { type CatalogRow, buildCatalog } from "./indicator-catalog.ts";

const PROCESSED_DIR = join(process.cwd(), "data", "processed");

function readJson(relativePath: string): unknown {
  return JSON.parse(readFileSync(join(PROCESSED_DIR, relativePath), "utf8"));
}

export function getMeta(): Meta {
  return MetaSchema.parse(readJson("meta.json"));
}

/** One indicator file. Pages should prefer relation files (smaller, already joined). */
export function getIndicator(id: string): IndicatorData {
  if (!/^[a-z0-9_]+$/.test(id)) throw new Error(`Invalid indicator id "${id}"`);
  return IndicatorFileSchema.parse(readJson(join("indicators", `${id}.json`)));
}

export function getRelation(id: RelationData["id"]): RelationData {
  return RelationFileSchema.parse(readJson(join("relations", `${id}.json`)));
}

/** All indicators with cadence, newest period, BPS update date, and the relations that use them. */
export function getIndicatorCatalog(): CatalogRow[] {
  const meta = getMeta();
  return buildCatalog(
    meta.indicators.map(({ id, title, source, latestPeriod, releasedAt, fetchedAt }) => ({
      id,
      title,
      bpsVar: source.bpsVar,
      latestPeriod,
      releasedAt,
      fetchedAt,
    })),
    (id) => [...new Set(getIndicator(id).observations.map((observation) => observation.period))],
    RELATIONS,
  );
}
