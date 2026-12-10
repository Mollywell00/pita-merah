// Server-side reader for data/processed/. Never import this file from a Client Component.
// Files are read with readFileSync: Next.js includes such reads in the static shell
// (node_modules/next/dist/docs/app/getting-started/caching.md, "Predictable values").

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type IndicatorData,
  IndicatorFileSchema,
  type Meta,
  MetaSchema,
  type RelationData,
  RelationFileSchema,
} from "./data-schema.ts";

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
