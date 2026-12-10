// Inspects BPS dynamic-table variables: dimensions, periods, and one data sample.
// Usage: node --env-file=.env.local --experimental-strip-types scripts/research/inspect-variable.ts <varId> [varId...]
// Writes: data/raw/research/inspect/var-<id>.json and tests/fixtures/bps/var-<id>.json

import { resolve } from "node:path";
import { bpsGet, bpsListAll, saveJson, saveRaw } from "../../etl/lib/bps-client.ts";

const DOMAIN = "0000";
const SAMPLE_PERIOD_COUNT = 2;
const FIXTURE_DIR = resolve(import.meta.dirname, "../../tests/fixtures/bps");

type Period = { th_id: number; th: string };
type ValueLabel = { val: number; label: string };

function labels(items: unknown, limit = 12): string {
  if (!Array.isArray(items)) return "(none)";
  const list = (items as ValueLabel[]).map((item) => item.label);
  const shown = list.slice(0, limit).join(" | ");
  return list.length > limit ? `${shown} | … (+${list.length - limit})` : shown;
}

function describeValues(datacontent: unknown): string {
  if (typeof datacontent !== "object" || datacontent === null) return "no datacontent";
  const values = Object.values(datacontent);
  const kinds = new Map<string, number>();
  for (const value of values) {
    const kind = typeof value === "number" ? "number" : `${typeof value}:${JSON.stringify(value)}`;
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  const summary = [...kinds.entries()].map(([kind, count]) => `${kind}=${count}`).join(", ");
  return `${values.length} cells (${summary})`;
}

async function inspect(varId: number): Promise<void> {
  const listPath = `/list/model`;
  const query = { var: varId, lang: "ind" };
  const periods = await bpsListAll<Period>(`${listPath}/th/domain/${DOMAIN}`, query);

  if (periods.length === 0) {
    console.log(`\n=== var ${varId}: no periods available ===`);
    return;
  }

  const sortedIds = periods.map((p) => p.th_id).sort((a, b) => a - b);
  const sampleIds = sortedIds.slice(-SAMPLE_PERIOD_COUNT);
  const data = await bpsGet(`${listPath}/data/domain/${DOMAIN}/var/${varId}/th/${sampleIds.join(";")}`, {
    lang: "ind",
  });

  await saveRaw(`research/inspect/var-${varId}.json`, { periods, data });
  await saveJson(resolve(FIXTURE_DIR, `var-${varId}.json`), data);

  const variable = Array.isArray(data.var) ? (data.var[0] as Record<string, unknown>) : {};
  const vervar = Array.isArray(data.vervar) ? (data.vervar as ValueLabel[]) : [];
  const periodLabels = periods.map((p) => p.th).sort();

  console.log(`\n=== var ${varId}: ${String(variable.label)} ===`);
  console.log(
    `unit: ${String(variable.unit)} | decimal: ${String(variable.decimal)} | availability: ${String(data["data-availability"])}`,
  );
  console.log(
    `periods: ${periods.length} (${periodLabels[0]} … ${periodLabels.at(-1)}) | sampled th ids: ${sampleIds.join(", ")}`,
  );
  console.log(
    `vervar "${String(data.labelvervar)}": ${vervar.length} items, has 9999=${vervar.some((v) => v.val === 9999)}`,
  );
  console.log(`  vervar sample: ${labels(vervar, 6)}`);
  console.log(
    `  vervar val sample: ${vervar
      .slice(0, 6)
      .map((v) => v.val)
      .join(", ")}`,
  );
  console.log(`turvar: ${labels(data.turvar)}`);
  console.log(`turtahun: ${labels(data.turtahun, 16)}`);
  console.log(`values: ${describeValues(data.datacontent)}`);
}

const ids = process.argv
  .slice(2)
  .map(Number)
  .filter((id) => Number.isInteger(id) && id > 0);
if (ids.length === 0) {
  console.log("Pass one or more variable ids.");
  process.exit(1);
}

for (const id of ids) {
  try {
    await inspect(id);
  } catch (error) {
    console.log(`\n=== var ${id}: FAILED — ${error instanceof Error ? error.message : String(error)} ===`);
  }
}
