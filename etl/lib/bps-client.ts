// Minimal BPS Web API client for the research phase (Tahap 0).
// The API key travels in the URL path, so request URLs must never be logged.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const BASE_URL = "https://webapi.bps.go.id/v1/api";
const REQUEST_DELAY_MS = 400;
const RAW_DIR = resolve(import.meta.dirname, "../../data/raw");

type QueryValue = string | number | undefined;

export type PageInfo = {
  page: number;
  pages: number;
  total?: number;
};

export function getApiKey(): string {
  const key = process.env.BPS_API_KEY;
  if (!key) {
    throw new Error("BPS_API_KEY is missing. Fill it in .env.local.");
  }
  return key;
}

function maskKey(text: string, key: string): string {
  return text.split(key).join("***");
}

export function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

function buildUrl(path: string, key: string, query: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) params.set(name, String(value));
  }
  const search = params.toString();
  return `${BASE_URL}${path}/key/${encodeURIComponent(key)}${search ? `?${search}` : ""}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Two kinds of failure are sent again after a pause, up to MAX_ATTEMPTS in total:
// HTTP 429 (BPS rate limit) and network errors (connection reset, DNS, TLS, timeout).
// Other HTTP errors are not retried: sending the same request again gives the same answer.
export const MAX_ATTEMPTS = 4;
const RETRY_BASE_MS = 2_000;
const RETRY_MAX_MS = 30_000;
const HTTP_TOO_MANY_REQUESTS = 429;
// One request (answer and body) may take this long. A hanging connection then fails and is retried.
export const REQUEST_TIMEOUT_MS = 60_000;

/**
 * True for errors of the network, not of BPS: fetch() rejects with TypeError("fetch failed")
 * when the connection fails, reading the body rejects with TypeError("terminated") when it breaks,
 * and AbortSignal.timeout() rejects with a TimeoutError.
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return error.message === "fetch failed" || error.message === "terminated";
  return error instanceof Error && error.name === "TimeoutError";
}

// "fetch failed" alone does not say why. The cause holds the reason, such as ECONNRESET.
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause: unknown = error.cause;
  if (!isRecord(cause)) return error.message;
  const detail =
    typeof cause.code === "string" ? cause.code : typeof cause.message === "string" ? cause.message : "";
  return detail ? `${error.message} (${detail})` : error.message;
}

/**
 * Pause before retry number `attempt` (1-based): the Retry-After header in seconds when BPS sends it,
 * else 2 s, 4 s, 8 s. Never longer than 30 s.
 */
export function retryDelayMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null || retryAfter.trim() === "" ? Number.NaN : Number(retryAfter);
  const ms = Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : RETRY_BASE_MS * 2 ** (attempt - 1);
  return Math.min(ms, RETRY_MAX_MS);
}

// Test seam: tests replace the network and the clock.
export type BpsClientDeps = {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
};

// Calls one endpoint. `path` starts with "/" and excludes the "/key/{key}" segment.
export async function bpsGet(
  path: string,
  query: Record<string, QueryValue> = {},
  deps: Partial<BpsClientDeps> = {},
): Promise<Record<string, unknown>> {
  const fetchFn = deps.fetch ?? fetch;
  const wait = deps.sleep ?? sleep;
  const key = getApiKey();
  try {
    const { status, body } = await fetchWithRetry(path, buildUrl(path, key, query), key, fetchFn, wait);
    await wait(REQUEST_DELAY_MS);

    if (!isRecord(body)) {
      throw new Error(`Unexpected body (HTTP ${status}) for ${path}`);
    }
    // BPS can return HTTP 200 with an error or "not-available" status.
    if (body.status !== "OK") {
      throw new Error(
        `BPS error for ${path}: HTTP ${status}, status=${String(body.status)}, ` +
          `availability=${String(body["data-availability"])}`,
      );
    }
    return body;
  } catch (error) {
    throw new Error(maskKey(describeError(error), key));
  }
}

// Sends one request and reads its JSON body, with the retries described at MAX_ATTEMPTS.
// After the last attempt it returns the last 429 answer, or throws the last network error.
async function fetchWithRetry(
  path: string,
  url: string,
  key: string,
  fetchFn: BpsClientDeps["fetch"],
  wait: BpsClientDeps["sleep"],
): Promise<{ status: number; body: unknown }> {
  for (let attempt = 1; ; attempt++) {
    let reason: string;
    let retryAfter: string | null = null;
    try {
      const response = await fetchFn(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      if (response.status !== HTTP_TOO_MANY_REQUESTS || attempt >= MAX_ATTEMPTS) {
        return { status: response.status, body: await response.json() };
      }
      reason = "HTTP 429";
      retryAfter = response.headers.get("retry-after");
    } catch (error) {
      if (!isNetworkError(error) || attempt >= MAX_ATTEMPTS) throw error;
      reason = describeError(error);
    }
    const ms = retryDelayMs(attempt, retryAfter);
    // The path has no key in it. The reason is masked in case an error cause quotes the URL.
    console.warn(
      `       ${maskKey(reason, key)} for ${path}: retry ${attempt}/${MAX_ATTEMPTS - 1} in ${ms / 1000} s`,
    );
    await wait(ms);
  }
}

// Reads every page of a list endpoint ("data": [PageInfo, items[]]).
export async function bpsListAll<T>(path: string, query: Record<string, QueryValue> = {}): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let pages = 1;
  do {
    const body = await bpsGet(path, { ...query, page });
    if (body["data-availability"] !== "available") return items;
    const data = body.data;
    if (!Array.isArray(data) || data.length < 2 || !Array.isArray(data[1])) {
      throw new Error(`Unexpected list shape for ${path}`);
    }
    const info = data[0] as PageInfo;
    pages = info.pages ?? 1;
    items.push(...(data[1] as T[]));
    page += 1;
  } while (page <= pages);
  return items;
}

// Writes JSON under data/raw/ (ignored by Git).
export async function saveRaw(relativePath: string, data: unknown): Promise<string> {
  return saveJson(resolve(RAW_DIR, relativePath), data);
}

export async function saveJson(absolutePath: string, data: unknown): Promise<string> {
  return saveText(absolutePath, `${JSON.stringify(data, null, 2)}\n`);
}

export async function saveRawText(relativePath: string, text: string): Promise<string> {
  return saveText(resolve(RAW_DIR, relativePath), text);
}

async function saveText(absolutePath: string, text: string): Promise<string> {
  await mkdir(dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, text, "utf8");
  return absolutePath;
}
