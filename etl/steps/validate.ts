// Step 2: validate the shape of a BPS dynamic-table response.
// BPS can answer HTTP 200 without data, so "data-availability" is checked first.

import { z } from "zod";

// Codes are numbers, but BPS sends the "no turvar" code as the string "0".
const Code = z.union([
  z.number(),
  z
    .string()
    .regex(/^-?\d+$/)
    .transform(Number),
]);

const ValueLabel = z.object({ val: Code, label: z.string() });

export const BpsDataResponseSchema = z.object({
  status: z.literal("OK"),
  "data-availability": z.literal("available"),
  last_update: z.string().nullish(), // "2025-05-15 15:16:29"
  var: z
    .array(z.object({ val: z.number(), label: z.string(), unit: z.string().nullable().optional() }))
    .min(1),
  turvar: z.array(ValueLabel).min(1),
  vervar: z.array(ValueLabel).min(1),
  tahun: z.array(ValueLabel).min(1),
  turtahun: z.array(ValueLabel).min(1),
  datacontent: z.record(z.string(), z.union([z.number(), z.string(), z.null()])),
});

export type ValueLabel = z.infer<typeof ValueLabel>;
export type BpsDataResponse = z.infer<typeof BpsDataResponseSchema>;

/** Newest "last_update" date (YYYY-MM-DD) over all responses, or null when BPS sends none. */
export function latestReleaseDate(responses: BpsDataResponse[]): string | null {
  const dates = responses
    .map((response) => response.last_update?.slice(0, 10))
    .filter((date): date is string => date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(date));
  return dates.length === 0 ? null : dates.sort().at(-1)!;
}

// Returns null when BPS reports no data for the request. Throws on an unexpected shape.
export function validateDataResponse(body: unknown, context: string): BpsDataResponse | null {
  if (typeof body === "object" && body !== null && "data-availability" in body) {
    if (body["data-availability"] !== "available") return null;
  }
  const result = BpsDataResponseSchema.safeParse(body);
  if (!result.success) {
    throw new Error(`Invalid BPS response for ${context}:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
