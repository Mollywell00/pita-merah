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

// The timestamp field gets a new value on every run. True when `next` equals the previous
// file text apart from that field, so the ETL can keep the file and Git stays clean when
// BPS has no new data (the scheduled workflow commits only real changes).
// CRLF is read as LF: Git on Windows (core.autocrlf) checks files out with CRLF.
export function isUnchanged<T extends object>(
  next: T,
  previousText: string | null,
  timestampKey: keyof T & string,
  serialize: (file: T) => string,
): boolean {
  if (previousText === null) return false;
  const text = previousText.replace(/\r\n/g, "\n");
  let previous: Record<string, unknown>;
  try {
    previous = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return false;
  }
  return serialize({ ...next, [timestampKey]: previous[timestampKey] }) === text;
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

// Writes `file` unless only its timestamp changed. Returns true when the file on disk changed.
async function writeIfChanged<T extends object>(
  dir: string,
  name: string,
  file: T,
  timestampKey: keyof T & string,
  serialize: (file: T) => string,
): Promise<boolean> {
  const path = resolve(dir, name);
  if (isUnchanged(file, await readText(path), timestampKey, serialize)) return false;
  await mkdir(dir, { recursive: true });
  await writeFile(path, serialize(file), "utf8");
  return true;
}

export async function readIndicator(id: string): Promise<IndicatorFile | null> {
  try {
    return JSON.parse(await readFile(resolve(INDICATOR_DIR, `${id}.json`), "utf8")) as IndicatorFile;
  } catch {
    return null;
  }
}

// Returns true when the file on disk changed, false when only `fetchedAt` would change.
export async function writeIndicator(file: IndicatorFile): Promise<boolean> {
  return writeIfChanged(INDICATOR_DIR, `${file.id}.json`, file, "fetchedAt", serializeIndicator);
}

// Writes a relation file. Callers write only after the quality checks pass,
// so a failed run never replaces the previous, valid file.
// Returns true when the file on disk changed, false when only `generatedAt` would change.
export async function writeRelation(file: RelationFile): Promise<boolean> {
  return writeIfChanged(RELATION_DIR, `${file.id}.json`, file, "generatedAt", serializeRelation);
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

type MetaFile = { generatedAt: string; indicators: MetaEntry[] };

export function serializeMeta(meta: MetaFile): string {
  return `${JSON.stringify(meta, null, 2)}\n`;
}

// Rebuilds data/processed/meta.json from every indicator file on disk.
// `generatedAt` changes only when an entry changes.
export async function writeMeta(): Promise<{ entries: MetaEntry[]; changed: boolean }> {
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
  const meta: MetaFile = { generatedAt: new Date().toISOString(), indicators: entries };
  const changed = await writeIfChanged(PROCESSED_DIR, "meta.json", meta, "generatedAt", serializeMeta);
  return { entries, changed };
}
