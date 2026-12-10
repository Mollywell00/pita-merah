import { describe, expect, it } from "vitest";
import { validateDataResponse } from "@/etl/steps/validate.ts";
import { loadFixture } from "./fixtures.ts";

describe("validateDataResponse", () => {
  it("accepts a real response and turns string codes into numbers", () => {
    // var 494 sends turvar as [{ val: "0", label: "Tidak ada" }]
    const response = validateDataResponse(loadFixture(494), "var 494");
    expect(response).not.toBeNull();
    expect(response!.turvar[0].val).toBe(0);
  });

  it("returns null when BPS reports no data", () => {
    const body = { status: "OK", "data-availability": "list-not-available" };
    expect(validateDataResponse(body, "empty")).toBeNull();
  });

  it("throws on an unexpected shape", () => {
    const body = { status: "OK", "data-availability": "available", var: [] };
    expect(() => validateDataResponse(body, "broken")).toThrow(/Invalid BPS response for broken/);
  });

  it("rejects a non-numeric code", () => {
    const body = structuredClone(loadFixture(494)) as { turvar: { val: unknown }[] };
    body.turvar[0].val = "abc";
    expect(() => validateDataResponse(body, "bad code")).toThrow();
  });
});
