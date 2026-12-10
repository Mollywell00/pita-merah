// Tahap 2b: correlation, answer sentences, and time-series helpers.

import { describe, expect, it } from "vitest";
import { answerCorrelation, answerR03 } from "@/lib/answers.ts";
import { formatMeasure, formatPoints } from "@/lib/format.ts";
import { correlationStrength, pearson } from "@/lib/stats.ts";
import { lineSegments, periodToTime } from "@/lib/time-series.ts";

const CAUSAL_WORDS = /menyebabkan|karena|akibat|mengakibatkan/i;
const line = (values: number[], slope: number) => values.map((x) => ({ x, y: slope * x + 1 }));

describe("pearson", () => {
  it("is 1 / -1 on a perfect line and null with too few points or no spread", () => {
    expect(pearson(line([1, 2, 3, 4, 5], 2))).toBeCloseTo(1);
    expect(pearson(line([1, 2, 3, 4, 5], -2))).toBeCloseTo(-1);
    expect(pearson(line([1, 2, 3, 4], 2))).toBeNull();
    expect(pearson([1, 2, 3, 4, 5].map((x) => ({ x, y: 3 })))).toBeNull();
  });

  it("bands the strength", () => {
    expect(correlationStrength(0.05)).toBe("none");
    expect(correlationStrength(-0.2)).toBe("weak");
    expect(correlationStrength(0.4)).toBe("moderate");
    expect(correlationStrength(-0.58)).toBe("strong");
  });
});

describe("answerCorrelation", () => {
  const phrases = { negative: "arah negatif", positive: "arah positif", none: "tidak berhubungan" };

  it("uses the sentence of the direction, the strength, r, and n", () => {
    expect(answerCorrelation({ when: "2025", pairs: line([1, 2, 3, 4, 5], -1), ...phrases })).toBe(
      "Pada 2025, arah negatif. Hubungannya kuat (koefisien korelasi -1,00, 5 provinsi).",
    );
  });

  it("says when there is no relation or too little data", () => {
    // Symmetric around the mean: r = 0.
    const flat = [1, -1, 0, -1, 1].map((y, index) => ({ x: index + 1, y }));
    expect(answerCorrelation({ when: "2025", pairs: flat, ...phrases })).toMatch(
      /^Pada 2025, tidak berhubungan/,
    );
    expect(answerCorrelation({ when: "2025", pairs: [], ...phrases })).toContain("belum cukup");
  });
});

describe("answerR03", () => {
  const trend = (label: string, a: number, b: number, month: string) => ({
    label,
    start: { period: `2015-${month}`, value: a },
    end: { period: `2025-${month}`, value: b },
  });

  it("says both move the same way", () => {
    const text = answerR03({
      regionName: "Indonesia",
      poverty: trend("Persentase penduduk miskin", 11.22, 8.47, "03"),
      unemployment: trend("Tingkat pengangguran terbuka", 5.81, 4.76, "02"),
    });
    expect(text).toBe(
      "Di Indonesia, persentase penduduk miskin turun dari 11,22% (Maret 2015) menjadi 8,47% (Maret 2025). " +
        "Tingkat pengangguran terbuka turun dari 5,81% (Februari 2015) menjadi 4,76% (Februari 2025). " +
        "Keduanya bergerak searah pada periode ini.",
    );
    expect(text).not.toMatch(CAUSAL_WORDS);
  });

  it("says opposite directions, and handles missing data", () => {
    const text = answerR03({
      regionName: "Bali",
      poverty: trend("Persentase penduduk miskin", 4, 4.5, "03"),
      unemployment: trend("Tingkat pengangguran terbuka", 2, 1.5, "08"),
    });
    expect(text).toContain("berlawanan arah");
    expect(
      answerR03({
        regionName: "Papua Selatan",
        poverty: { label: "x", start: null, end: null },
        unemployment: { label: "y", start: null, end: null },
      }),
    ).toContain("belum cukup");
  });
});

describe("formatPoints", () => {
  it("always shows the sign of a change", () => {
    expect(formatPoints(-0.44)).toBe("-0,44 poin");
    expect(formatPoints(1.2)).toBe("+1,20 poin");
    expect(formatPoints(0)).toBe("0,00 poin");
    expect(formatMeasure(-0.5, "percentage_point", { decimals: 1 })).toBe("-0,5 poin");
    expect(formatMeasure(7.5, "percent", { decimals: 1 })).toBe("7,5%");
  });
});

describe("lineSegments", () => {
  it("breaks at null values and at gaps longer than the cadence, never at 0", () => {
    const segments = lineSegments(
      [
        { period: "2023-03", value: 9.36 },
        { period: "2022-09", value: 9.57 },
        // 2023-09 not released: 12-month gap
        { period: "2024-03", value: 9.03 },
        { period: "2024-09", value: 8.57 },
        { period: "2025-03", value: null },
        { period: "2025-09", value: 0 },
      ],
      6,
    );
    expect(segments.map((segment) => segment.map((point) => point.period))).toEqual([
      ["2022-09", "2023-03"],
      ["2024-03", "2024-09"],
      ["2025-09"],
    ]);
    expect(segments[2][0].value).toBe(0);
  });

  it("maps periods to time", () => {
    expect(periodToTime("2025-01")).toBe(2025);
    expect(periodToTime("2025-07")).toBe(2025.5);
    expect(periodToTime("2025")).toBe(2025.5);
  });
});
