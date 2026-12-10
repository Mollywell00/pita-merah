import { describe, expect, it } from "vitest";
import {
  EMPTY_VALUE,
  formatCompact,
  formatDate,
  formatNumber,
  formatPercent,
  formatPeriod,
  formatRupiah,
  formatRupiahCompact,
  formatValue,
} from "@/lib/format.ts";

describe("formatNumber", () => {
  it("uses dots for thousands and a comma for decimals", () => {
    expect(formatNumber(1234567)).toBe("1.234.567");
    expect(formatNumber(1234.56, 1)).toBe("1.234,6");
  });

  it("does not print -0 after rounding", () => {
    expect(formatNumber(-0.04, 1)).toBe("0,0");
  });

  it("shows a dash for null and keeps 0 as 0", () => {
    expect(formatNumber(null)).toBe(EMPTY_VALUE);
    expect(formatNumber(0)).toBe("0");
  });
});

describe("formatPercent", () => {
  it("writes a comma decimal and no space before %", () => {
    expect(formatPercent(4.7)).toBe("4,7%");
    expect(formatPercent(4.734, 2)).toBe("4,73%");
    expect(formatPercent(-1.25, 2)).toBe("-1,25%");
  });

  it("shows a dash for null", () => {
    expect(formatPercent(null)).toBe(EMPTY_VALUE);
  });
});

describe("formatCompact", () => {
  it.each([
    [950, "950"],
    [1500, "1,5 rb"],
    [3_200_000, "3,2 jt"],
    [3_000_000, "3 jt"],
    [1_250_000_000, "1,3 M"],
    [21_000_000_000_000, "21 T"],
    [-3_200_000, "-3,2 jt"],
  ])("%d -> %s", (input, expected) => {
    expect(formatCompact(input)).toBe(expected);
  });
});

describe("formatRupiah", () => {
  it("writes Rp without a space", () => {
    expect(formatRupiah(3_200_000)).toBe("Rp3.200.000");
    expect(formatRupiahCompact(3_200_000)).toBe("Rp3,2 jt");
  });

  it("puts the minus sign before Rp", () => {
    expect(formatRupiah(-5000)).toBe("-Rp5.000");
    expect(formatRupiahCompact(-5000)).toBe("-Rp5 rb");
  });

  it("shows a dash for null", () => {
    expect(formatRupiah(null)).toBe(EMPTY_VALUE);
    expect(formatRupiahCompact(null)).toBe(EMPTY_VALUE);
  });
});

describe("formatValue", () => {
  it("follows the unit", () => {
    expect(formatValue(4.7, "percent", { decimals: 1 })).toBe("4,7%");
    expect(formatValue(3_200_000, "rupiah")).toBe("Rp3.200.000");
    expect(formatValue(3_200_000, "rupiah", { compact: true })).toBe("Rp3,2 jt");
    expect(formatValue(12_850, "rupiah_per_kg")).toBe("Rp12.850/kg");
    expect(formatValue(281_603_800, "person", { compact: true })).toBe("281,6 jt");
    expect(formatValue(105.23, "index", { decimals: 2 })).toBe("105,23");
    expect(formatValue(null, "index")).toBe(EMPTY_VALUE);
  });
});

describe("formatPeriod", () => {
  it.each([
    ["2025", "2025"],
    ["2026-11", "Nov 2026"],
    ["2026-08", "Agu 2026"],
    ["2026-Q3", "Q3 2026"],
    ["2026-S1", "Semester I 2026"],
    ["2026-S2", "Semester II 2026"],
  ])("%s -> %s", (input, expected) => {
    expect(formatPeriod(input)).toBe(expected);
  });

  it("writes the full month name in long style", () => {
    expect(formatPeriod("2026-08", "long")).toBe("Agustus 2026");
  });

  it("throws on an unknown format", () => {
    expect(() => formatPeriod("2026-13")).toThrow(/Unknown period/);
    expect(() => formatPeriod("11/2026")).toThrow(/Unknown period/);
  });
});

describe("formatDate", () => {
  it("uses Jakarta time", () => {
    // 20:00 UTC on 9 Dec = 03:00 WIB on 10 Dec
    expect(formatDate("2026-12-09T20:00:00Z")).toBe("10 Des 2026");
  });

  it("shows a dash for null and throws on an invalid date", () => {
    expect(formatDate(null)).toBe(EMPTY_VALUE);
    expect(() => formatDate("bukan tanggal")).toThrow(/Invalid date/);
  });
});
