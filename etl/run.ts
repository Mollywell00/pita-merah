// ETL entry point. Usage:
//   npm run etl                      all indicators
//   npm run etl -- --only=poverty_rate,cpi
//   npm run etl -- --relations-only  rebuild relations from files on disk (no BPS calls)
// Exit code 1 when any indicator fails. A failed indicator keeps its previous file.

import { INDICATORS, type IndicatorConfig } from "./config/indicators.ts";
import { derivePopulation } from "./derived/population.ts";
import type { IndicatorFile, Observation, QualityIssue } from "./lib/types.ts";
import {
  RELATIONS,
  type RelationBuild,
  type RelationDefinition,
  type RelationInputs,
} from "./relations/registry.ts";
import { fetchIndicator } from "./steps/fetch.ts";
import { normalizeCells } from "./steps/normalize.ts";
import { parseDataResponse } from "./steps/parse.ts";
import { checkQuality, checkRelationRows, latestPeriod } from "./steps/quality.ts";
import { readIndicator, writeIndicator, writeMeta, writeRelation } from "./steps/save.ts";
import { latestReleaseDate } from "./steps/validate.ts";

function selectedIndicators(): IndicatorConfig[] {
  const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
  if (!only) return [...INDICATORS];
  const ids = only.split(",").map((id) => id.trim());
  const unknown = ids.filter((id) => !INDICATORS.some((indicator) => indicator.id === id));
  if (unknown.length > 0) throw new Error(`Unknown indicator id(s): ${unknown.join(", ")}`);
  return INDICATORS.filter((indicator) => ids.includes(indicator.id));
}

function report(id: string, rows: Observation[], issues: QualityIssue[]): void {
  const values = rows.filter((row) => row.value !== null).length;
  const status = issues.some((issue) => issue.level === "error") ? "FAIL" : "ok  ";
  console.log(`${status} ${id.padEnd(32)} rows=${rows.length} values=${values} latest=${latestPeriod(rows)}`);
  for (const issue of issues) console.log(`       [${issue.level}] ${issue.check}: ${issue.message}`);
}

async function processIndicator(config: IndicatorConfig, fetchedAt: string): Promise<boolean> {
  const responses = await fetchIndicator(config);
  const rows = normalizeCells(responses.flatMap(parseDataResponse), config);
  const previous = await readIndicator(config.id);
  const issues = checkQuality(rows, config, previous?.latestPeriod ?? null);
  report(config.id, rows, issues);
  if (issues.some((issue) => issue.level === "error")) return false;

  const file: IndicatorFile = {
    id: config.id,
    title: config.title,
    unit: config.unit,
    decimals: config.decimals,
    source: { name: "BPS", bpsVar: config.bpsVar },
    fetchedAt,
    releasedAt: latestReleaseDate(responses),
    latestPeriod: latestPeriod(rows),
    observations: rows,
  };
  await writeIndicator(file);
  return true;
}

async function buildPopulation(fetchedAt: string): Promise<boolean> {
  const [grdp, perCapita] = await Promise.all([readIndicator("grdp"), readIndicator("grdp_per_capita")]);
  if (!grdp || !perCapita) {
    console.log("FAIL population: grdp or grdp_per_capita file is missing");
    return false;
  }
  const rows = derivePopulation(grdp.observations, perCapita.observations);
  const issues = rows.every((row) => row.value === null)
    ? [{ level: "error" as const, check: "empty", message: "No values at all" }]
    : [];
  report("population", rows, issues);
  if (issues.length > 0) return false;

  await writeIndicator({
    id: "population",
    title: "Jumlah penduduk (turunan dari PDRB ÷ PDRB per kapita)",
    unit: "person",
    decimals: 0,
    source: { name: "BPS", bpsVar: null, derivedFrom: ["grdp", "grdp_per_capita"] },
    fetchedAt,
    releasedAt:
      [grdp.releasedAt, perCapita.releasedAt]
        .filter((date) => date)
        .sort()
        .at(-1) ?? null,
    latestPeriod: latestPeriod(rows),
    observations: rows,
  });
  return true;
}

// Step 5 + 6 for one relation. A relation fails when an input file is missing or a check fails.
async function buildRelation(
  definition: RelationDefinition & { build: RelationBuild },
  generatedAt: string,
): Promise<boolean> {
  const inputs: RelationInputs = {};
  for (const id of definition.indicators) {
    const file = await readIndicator(id);
    if (!file) {
      console.log(`FAIL ${definition.id}: input "${id}" is missing`);
      return false;
    }
    inputs[id] = file;
  }

  const { rows, notes } = definition.build(inputs);
  const issues = checkRelationRows(rows);
  const status = issues.some((issue) => issue.level === "error") ? "FAIL" : "ok  ";
  console.log(`${status} ${definition.id.padEnd(32)} rows=${rows.length}`);
  for (const issue of issues) console.log(`       [${issue.level}] ${issue.check}: ${issue.message}`);
  if (status === "FAIL") return false;

  const periods = rows
    .filter((row) => Object.values(row.values).some((value) => value !== null))
    .map((row) => row.period)
    .sort();
  await writeRelation({
    id: definition.id,
    theme: definition.theme,
    title: definition.title,
    question: definition.question,
    scope: definition.scope,
    generatedAt,
    latestPeriod: periods.at(-1) ?? null,
    indicators: Object.values(inputs).map((file) => ({
      id: file.id,
      title: file.title,
      unit: file.unit,
      decimals: file.decimals,
      source: file.source,
      fetchedAt: file.fetchedAt,
      releasedAt: file.releasedAt,
      latestPeriod: file.latestPeriod,
    })),
    notes,
    rows,
  });
  return true;
}

async function main(): Promise<void> {
  const fetchedAt = new Date().toISOString();
  // --relations-only: rebuild relation files from the indicator files on disk, without calling BPS.
  const relationsOnly = process.argv.includes("--relations-only");
  const indicators = relationsOnly ? [] : selectedIndicators();
  const failed: string[] = [];

  for (const config of indicators) {
    try {
      if (!(await processIndicator(config, fetchedAt))) failed.push(config.id);
    } catch (error) {
      failed.push(config.id);
      console.log(`FAIL ${config.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  if (indicators.some((indicator) => indicator.id === "grdp" || indicator.id === "grdp_per_capita")) {
    if (!(await buildPopulation(fetchedAt))) failed.push("population");
  }

  // Relations are rebuilt from the files on disk, so they also run after a partial --only run.
  console.log("");
  for (const definition of RELATIONS) {
    const { build } = definition;
    if (!build) continue;
    try {
      if (!(await buildRelation({ ...definition, build }, fetchedAt))) failed.push(definition.id);
    } catch (error) {
      failed.push(definition.id);
      console.log(`FAIL ${definition.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const meta = await writeMeta();
  console.log(`\nmeta.json: ${meta.length} indicator file(s)`);
  if (failed.length > 0) {
    console.log(`Failed: ${failed.join(", ")}`);
    process.exitCode = 1;
  }
}

await main();
