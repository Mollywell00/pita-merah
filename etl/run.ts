// ETL entry point. Usage:
//   npm run etl                      all indicators
//   npm run etl -- --only=poverty_rate,cpi
//   npm run etl -- --relations-only  rebuild relations from files on disk (no BPS calls)
// Exit code 1 when any indicator fails. A failed indicator keeps its previous file.
// A file whose data did not change is not rewritten, so a run without new BPS data leaves Git clean.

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

// changed = file rewritten, same = data unchanged (file kept), failed = previous file kept.
type Outcome = "changed" | "same" | "failed";

const STATUS: Record<Outcome, string> = { changed: "new ", same: "same", failed: "FAIL" };

function hasError(issues: QualityIssue[]): boolean {
  return issues.some((issue) => issue.level === "error");
}

function report(id: string, rows: Observation[], issues: QualityIssue[], outcome: Outcome): void {
  const values = rows.filter((row) => row.value !== null).length;
  console.log(
    `${STATUS[outcome]} ${id.padEnd(32)} rows=${rows.length} values=${values} latest=${latestPeriod(rows)}`,
  );
  for (const issue of issues) console.log(`       [${issue.level}] ${issue.check}: ${issue.message}`);
}

async function processIndicator(config: IndicatorConfig, fetchedAt: string): Promise<Outcome> {
  const responses = await fetchIndicator(config);
  const rows = normalizeCells(responses.flatMap(parseDataResponse), config);
  const previous = await readIndicator(config.id);
  const issues = checkQuality(rows, config, previous?.latestPeriod ?? null);
  if (hasError(issues)) {
    report(config.id, rows, issues, "failed");
    return "failed";
  }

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
  const outcome: Outcome = (await writeIndicator(file)) ? "changed" : "same";
  report(config.id, rows, issues, outcome);
  return outcome;
}

async function buildPopulation(fetchedAt: string): Promise<Outcome> {
  const [grdp, perCapita] = await Promise.all([readIndicator("grdp"), readIndicator("grdp_per_capita")]);
  if (!grdp || !perCapita) {
    console.log("FAIL population: grdp or grdp_per_capita file is missing");
    return "failed";
  }
  const rows = derivePopulation(grdp.observations, perCapita.observations);
  const issues = rows.every((row) => row.value === null)
    ? [{ level: "error" as const, check: "empty", message: "No values at all" }]
    : [];
  if (issues.length > 0) {
    report("population", rows, issues, "failed");
    return "failed";
  }

  const written = await writeIndicator({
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
  const outcome: Outcome = written ? "changed" : "same";
  report("population", rows, issues, outcome);
  return outcome;
}

// Step 5 + 6 for one relation. A relation fails when an input file is missing or a check fails.
async function buildRelation(
  definition: RelationDefinition & { build: RelationBuild },
  generatedAt: string,
): Promise<Outcome> {
  const inputs: RelationInputs = {};
  for (const id of definition.indicators) {
    const file = await readIndicator(id);
    if (!file) {
      console.log(`FAIL ${definition.id}: input "${id}" is missing`);
      return "failed";
    }
    inputs[id] = file;
  }

  const { rows, notes } = definition.build(inputs);
  const issues = checkRelationRows(rows);
  const printIssues = () => {
    for (const issue of issues) console.log(`       [${issue.level}] ${issue.check}: ${issue.message}`);
  };
  if (hasError(issues)) {
    console.log(`${STATUS.failed} ${definition.id.padEnd(32)} rows=${rows.length}`);
    printIssues();
    return "failed";
  }

  const periods = rows
    .filter((row) => Object.values(row.values).some((value) => value !== null))
    .map((row) => row.period)
    .sort();
  const written = await writeRelation({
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
  const outcome: Outcome = written ? "changed" : "same";
  console.log(`${STATUS[outcome]} ${definition.id.padEnd(32)} rows=${rows.length}`);
  printIssues();
  return outcome;
}

async function main(): Promise<void> {
  const fetchedAt = new Date().toISOString();
  // --relations-only: rebuild relation files from the indicator files on disk, without calling BPS.
  const relationsOnly = process.argv.includes("--relations-only");
  const indicators = relationsOnly ? [] : selectedIndicators();
  const failed: string[] = [];
  const changed: string[] = [];

  // Runs one step and records its outcome. A thrown error counts as a failure.
  async function run(id: string, step: () => Promise<Outcome>): Promise<void> {
    let outcome: Outcome;
    try {
      outcome = await step();
    } catch (error) {
      outcome = "failed";
      console.log(`FAIL ${id}: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (outcome === "failed") failed.push(id);
    if (outcome === "changed") changed.push(id);
  }

  for (const config of indicators) {
    await run(config.id, () => processIndicator(config, fetchedAt));
  }

  if (indicators.some((indicator) => indicator.id === "grdp" || indicator.id === "grdp_per_capita")) {
    await run("population", () => buildPopulation(fetchedAt));
  }

  // Relations are rebuilt from the files on disk, so they also run after a partial --only run.
  console.log("");
  for (const definition of RELATIONS) {
    const { build } = definition;
    if (!build) continue;
    await run(definition.id, () => buildRelation({ ...definition, build }, fetchedAt));
  }

  const meta = await writeMeta();
  if (meta.changed) changed.push("meta");
  console.log(`\nmeta.json: ${meta.entries.length} indicator file(s)`);
  console.log(changed.length > 0 ? `Changed: ${changed.join(", ")}` : "No data changed.");
  if (failed.length > 0) {
    console.log(`Failed: ${failed.join(", ")}`);
    process.exitCode = 1;
  }
}

await main();
