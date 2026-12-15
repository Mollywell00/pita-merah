import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_ATTEMPTS, bpsGet, isNetworkError, retryDelayMs } from "@/etl/lib/bps-client.ts";

const TEST_KEY = "test-key-123";
const OK_BODY = { status: "OK", "data-availability": "available", data: [] };
const LIMIT_BODY = { status: "Error", message: "Too Many Requests" };

function reply(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

describe("retryDelayMs", () => {
  it("doubles the pause for each retry", () => {
    expect([1, 2, 3].map((attempt) => retryDelayMs(attempt, null))).toEqual([2000, 4000, 8000]);
  });

  it("uses Retry-After in seconds when BPS sends it", () => {
    expect(retryDelayMs(1, "5")).toBe(5000);
    expect(retryDelayMs(1, "0")).toBe(0);
  });

  it("ignores an unreadable Retry-After and never waits longer than 30 s", () => {
    expect(retryDelayMs(2, "soon")).toBe(4000);
    expect(retryDelayMs(1, "")).toBe(2000);
    expect(retryDelayMs(1, "120")).toBe(30_000);
    expect(retryDelayMs(10, null)).toBe(30_000);
  });
});

describe("bpsGet", () => {
  beforeEach(() => {
    vi.stubEnv("BPS_API_KEY", TEST_KEY);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("retries after HTTP 429 and returns the body of the next good answer", async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(reply(429, LIMIT_BODY))
      .mockResolvedValueOnce(reply(429, LIMIT_BODY, { "Retry-After": "3" }))
      .mockResolvedValueOnce(reply(200, OK_BODY));
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    await expect(bpsGet("/list/model/th/domain/0000", {}, { fetch, sleep })).resolves.toEqual(OK_BODY);
    expect(fetch).toHaveBeenCalledTimes(3);
    // Two retry pauses, then the normal pause between requests.
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([2000, 3000, 400]);
  });

  it("does not retry other errors", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(reply(500, LIMIT_BODY));
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    await expect(bpsGet("/x", {}, { fetch, sleep })).rejects.toThrow("HTTP 500");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("gives up after MAX_ATTEMPTS and never shows the key in the error", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (url) => {
      // The key is in the URL path; make sure it would leak if the URL were in the message.
      expect(String(url)).toContain(TEST_KEY);
      return reply(429, LIMIT_BODY);
    });
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    const error = await bpsGet("/x", {}, { fetch, sleep }).catch((caught: unknown) => caught as Error);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toContain("HTTP 429");
    expect(error.message).not.toContain(TEST_KEY);
    expect(fetch).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(console.warn).toHaveBeenCalledTimes(MAX_ATTEMPTS - 1);
    expect(vi.mocked(console.warn).mock.calls.flat().join(" ")).not.toContain(TEST_KEY);
  });

  it("retries a network error and names its cause in the log", async () => {
    const reset = new TypeError("fetch failed", { cause: { code: "ECONNRESET" } });
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValueOnce(reset)
      .mockResolvedValueOnce(reply(200, OK_BODY));
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    await expect(bpsGet("/x", {}, { fetch, sleep })).resolves.toEqual(OK_BODY);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([2000, 400]);
    expect(vi.mocked(console.warn).mock.calls.flat().join(" ")).toContain("fetch failed (ECONNRESET) for /x");
  });

  it("gives every request a time limit", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(reply(200, OK_BODY));
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    await bpsGet("/x", {}, { fetch, sleep });
    expect(fetch.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("gives up on a network error after MAX_ATTEMPTS and shows the cause, not the key", async () => {
    // A cause that quotes the URL, to check the key is masked in the log and in the error.
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (url) => {
      throw new TypeError("fetch failed", { cause: new Error(`connect ETIMEDOUT ${String(url)}`) });
    });
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    const error = await bpsGet("/x", {}, { fetch, sleep }).catch((caught: unknown) => caught as Error);
    expect(error.message).toContain("fetch failed (connect ETIMEDOUT");
    expect(error.message).not.toContain(TEST_KEY);
    expect(fetch).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(vi.mocked(console.warn).mock.calls.flat().join(" ")).not.toContain(TEST_KEY);
  });

  it("does not retry an error that is not of the network", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response("<html>", { status: 200 }));
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    // An HTML page instead of JSON: the same request gives the same page, so no retry.
    await expect(bpsGet("/x", {}, { fetch, sleep })).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("isNetworkError", () => {
  it("accepts fetch, body and timeout failures only", () => {
    expect(isNetworkError(new TypeError("fetch failed"))).toBe(true);
    expect(isNetworkError(new TypeError("terminated"))).toBe(true);
    expect(isNetworkError(new DOMException("The operation timed out.", "TimeoutError"))).toBe(true);
    expect(isNetworkError(new TypeError("x is not a function"))).toBe(false);
    expect(isNetworkError(new SyntaxError("Unexpected token <"))).toBe(false);
  });
});
