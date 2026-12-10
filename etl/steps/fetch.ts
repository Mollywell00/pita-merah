// Step 1: fetch one indicator from the BPS API in batches of years.
// Raw responses are kept in data/raw/etl/ (ignored by Git) for debugging and re-runs.

import type { IndicatorConfig } from "../config/indicators.ts";
import { bpsGet, bpsListAll, saveRaw } from "../lib/bps-client.ts";
import { type BpsDataResponse, validateDataResponse } from "./validate.ts";

const DOMAIN = "0000";
const YEARS_PER_REQUEST = 3;
const BPS_YEAR_OFFSET = 1900; // BPS year code = year - 1900

type PeriodItem = { th_id: number; th: string };

export async function fetchIndicator(config: IndicatorConfig): Promise<BpsDataResponse[]> {
  const periods = await bpsListAll<PeriodItem>(`/list/model/th/domain/${DOMAIN}`, {
    var: config.bpsVar,
    lang: "ind",
  });
  const yearIds = periods
    .map((period) => period.th_id)
    .filter((id) => id + BPS_YEAR_OFFSET >= config.startYear)
    .sort((a, b) => a - b);

  // Filter on the server when exactly one turvar is needed (smaller responses).
  const turvarCodes = config.turvar ? Object.keys(config.turvar.values) : [];
  const turvarQuery = turvarCodes.length === 1 ? Number(turvarCodes[0]) : undefined;

  const responses: BpsDataResponse[] = [];
  for (let i = 0; i < yearIds.length; i += YEARS_PER_REQUEST) {
    const batch = yearIds.slice(i, i + YEARS_PER_REQUEST);
    const path = `/list/model/data/domain/${DOMAIN}/var/${config.bpsVar}/th/${batch.join(";")}`;
    const body = await bpsGet(path, { lang: "ind", turvar: turvarQuery });
    await saveRaw(`etl/${config.id}/th-${batch[0]}-${batch.at(-1)}.json`, body);

    const response = validateDataResponse(body, `${config.id} ${path}`);
    if (response) responses.push(response);
  }
  return responses;
}
