// Helpers to load raw BPS fixtures (tests/fixtures/bps/var-<id>.json).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const FIXTURE_DIR = resolve(import.meta.dirname, "../../fixtures/bps");

export function loadFixture(bpsVar: number): unknown {
  return JSON.parse(readFileSync(resolve(FIXTURE_DIR, `var-${bpsVar}.json`), "utf8"));
}
