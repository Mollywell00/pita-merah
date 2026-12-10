import { describe, expect, it } from "vitest";
import { buildKey, parseDataResponse } from "@/etl/steps/parse.ts";
import { validateDataResponse } from "@/etl/steps/validate.ts";
import { loadFixture } from "./fixtures.ts";

describe("buildKey", () => {
  it("joins the five codes without a separator", () => {
    expect(buildKey(1100, 494, 0, 123, 0)).toBe("110049401230");
  });
});

describe("parseDataResponse", () => {
  it("reads every cell that exists in datacontent", () => {
    const response = validateDataResponse(loadFixture(494), "var 494")!;
    const cells = parseDataResponse(response);
    expect(cells).toHaveLength(Object.keys(response.datacontent).length);

    const aceh2023 = cells.find((cell) => cell.vervar.val === 1100 && cell.tahun.label === "2023");
    expect(aceh2023?.value).toBe(73.4);
  });

  it("skips combinations that are missing from datacontent", () => {
    const response = validateDataResponse(loadFixture(494), "var 494")!;
    const key = buildKey(1100, 494, 0, 123, 0);
    const datacontent = { ...response.datacontent };
    delete datacontent[key];
    const cells = parseDataResponse({ ...response, datacontent });
    expect(cells.some((cell) => cell.vervar.val === 1100 && cell.tahun.val === 123)).toBe(false);
  });
});
