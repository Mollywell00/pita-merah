// Step 6: write processed indicator files and the metadata index.
// One observation per line keeps Git diffs readable.

import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { IndicatorFile, RelationFile, RelationId } from "../lib/types.ts";

export const PROCESSED_DIR = resolve(import.meta.dirname, "../../data/processed");
const INDICATOR_DIR = resolve(PROCESSED_DIR, "indicators");
const RELATION_DIR = resolve(PROCESSED_DIR, "relations");

// Pretty header, then one array item per line.
function serializeWithRows<T extends object>(file: T, rowsKey: keyof T & string): string {
  const { [rowsKey]: rows, ...header } = file as Record<string, unknown>;
  if (!Array.isArray(rows)) throw new Error(`"${rowsKey}" is not an array`);
  const headerJson = JSON.stringify(header, null, 2).replace(/\n}$/, "");
  const lines = rows.map((row) => `    ${JSON.stringify(row)}`);
  return `${headerJson},\n  "${rowsKey}": [\n${lines.join(",\n")}\n  ]\n}\n`;
}

export function serializeIndicator(file: IndicatorFile): string {
  return serializeWithRows(file, "observations");
}

export function serializeRelation(file: RelationFile): string {
  return serializeWithRows(file, "rows");
}

export async function readIndicator(id: string): Promise<IndicatorFile | null> {
  try {
    return JSON.parse(await readFile(resolve(INDICATOR_DIR, `${id}.json`), "utf8")) as IndicatorFile;
  } catch {
    return null;
  }
}

export async function writeIndicator(file: IndicatorFile): Promise<void> {
  await mkdir(INDICATOR_DIR, { recursive: true });
  await writeFile(resolve(INDICATOR_DIR, `${file.id}.json`), serializeIndicator(file), "utf8");
}

// Writes a relation file. Callers write only after the quality checks pass,
// so a failed run never replaces the previous, valid file.
export async function writeRelation(file: RelationFile): Promise<void> {
  await mkdir(RELATION_DIR, { recursive: true });
  await writeFile(resolve(RELATION_DIR, `${file.id}.json`), serializeRelation(file), "utf8");
}

export async function readRelation(id: RelationId): Promise<RelationFile | null> {
  try {
    return JSON.parse(await readFile(resolve(RELATION_DIR, `${id}.json`), "utf8")) as RelationFile;
  } catch {
    return null;
  }
}

export type MetaEntry = Pick<
  IndicatorFile,
  "id" | "title" | "unit" | "source" | "fetchedAt" | "releasedAt" | "latestPeriod"
> & {
  observationCount: number;
};

// Rebuilds data/processed/meta.json from every indicator file on disk.
export async function writeMeta(): Promise<MetaEntry[]> {
  await mkdir(INDICATOR_DIR, { recursive: true });
  const names = (await readdir(INDICATOR_DIR)).filter((name) => name.endsWith(".json")).sort();
  const entries: MetaEntry[] = [];
  for (const name of names) {
    const file = await readIndicator(name.replace(/\.json$/, ""));
    if (!file) continue;
    entries.push({
      id: file.id,
      title: file.title,
      unit: file.unit,
      source: file.source,
      fetchedAt: file.fetchedAt,
      releasedAt: file.releasedAt ?? null,
      latestPeriod: file.latestPeriod,
      observationCount: file.observations.length,
    });
  }
  await writeFile(
    resolve(PROCESSED_DIR, "meta.json"),
    `${JSON.stringify({ generatedAt: new Date().toISOString(), indicators: entries }, null, 2)}\n`,
    "utf8",
  );
  return entries;
}
