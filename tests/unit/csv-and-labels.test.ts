import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv.ts";
import { EDUCATION_ORDER, byEducationOrder } from "@/lib/labels.ts";
import { wrapWords } from "@/lib/text.ts";

describe("toCsv", () => {
  it("writes a header, rows, and CRLF line ends", () => {
    expect(toCsv({ header: ["a", "b"], rows: [["x", 1.5]] })).toBe("a,b\r\nx,1.5\r\n");
  });

  it("writes null as an empty cell, never 0", () => {
    expect(toCsv({ header: ["a", "b"], rows: [["x", null]] })).toBe("a,b\r\nx,\r\n");
  });

  it("quotes cells with commas, quotes, or line breaks", () => {
    expect(toCsv({ header: ["a"], rows: [['Rp1,5 "jt"'], ["dua\nbaris"]] })).toBe(
      'a\r\n"Rp1,5 ""jt"""\r\n"dua\nbaris"\r\n',
    );
  });
});

describe("byEducationOrder", () => {
  it("sorts education levels from low to high, unknown last", () => {
    expect(["university", "unknown", "primary", "junior_high"].sort(byEducationOrder)).toEqual([
      "primary",
      "junior_high",
      "university",
      "unknown",
    ]);
  });

  it("starts with no school and ends with university", () => {
    expect(EDUCATION_ORDER[0]).toBe("no_school");
    expect(EDUCATION_ORDER.at(-1)).toBe("university");
  });
});

describe("wrapWords", () => {
  it("keeps short text on one line", () => {
    expect(wrapWords("Tidak tamat SD", 20)).toEqual(["Tidak tamat SD"]);
  });

  it("wraps at spaces and after slashes, without cutting words", () => {
    expect(wrapWords("Tidak/belum pernah sekolah", 19)).toEqual(["Tidak/belum pernah", "sekolah"]);
    expect(wrapWords("Tidak/belum pernah sekolah", 8)).toEqual(["Tidak/", "belum pernah sekolah"]);
  });
});
