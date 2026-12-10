import type { IndicatorFile, JoinedRow } from "../lib/types.ts";

export type RelationInputs = Record<string, IndicatorFile>;
export type RelationBuild = (inputs: RelationInputs) => { rows: JoinedRow[]; notes: string[] };

/** Reads one input, with a clear error when the registry and the build function disagree. */
export function input(inputs: RelationInputs, id: string): IndicatorFile {
  const file = inputs[id];
  if (!file) throw new Error(`Relation input "${id}" is missing`);
  return file;
}
