// Step 3: read values from `datacontent`.
// Keys are vervar + var + turvar + tahun + turtahun codes joined without a separator.
// Code lengths vary, so a key cannot be split safely: keys are built from every combination instead.

import type { BpsDataResponse, ValueLabel } from "./validate.ts";

export type RawCell = {
  vervar: ValueLabel;
  turvar: ValueLabel;
  tahun: ValueLabel;
  turtahun: ValueLabel;
  value: number | string | null;
};

export function buildKey(
  vervar: number,
  variable: number,
  turvar: number,
  tahun: number,
  turtahun: number,
): string {
  return `${vervar}${variable}${turvar}${tahun}${turtahun}`;
}

export function parseDataResponse(response: BpsDataResponse): RawCell[] {
  const variable = response.var[0].val;
  const cells: RawCell[] = [];
  for (const vervar of response.vervar) {
    for (const turvar of response.turvar) {
      for (const tahun of response.tahun) {
        for (const turtahun of response.turtahun) {
          const key = buildKey(vervar.val, variable, turvar.val, tahun.val, turtahun.val);
          if (!(key in response.datacontent)) continue; // no data for this combination
          cells.push({ vervar, turvar, tahun, turtahun, value: response.datacontent[key] });
        }
      }
    }
  }
  return cells;
}
