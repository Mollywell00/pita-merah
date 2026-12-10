// Tahap 2c: answer sentences of R4, R5, and R7.

import { describe, expect, it } from "vitest";
import { answerR04, answerR05, answerR07, monthlyChangePairs, percentChange } from "@/lib/answers";

describe("percentChange", () => {
  it("is the change from a to b in percent, null when a is not positive", () => {
    expect(percentChange(100, 108)).toBeCloseTo(8);
    expect(percentChange(0, 5)).toBeNull();
  });
});

describe("answerR04", () => {
  const start = { period: "2024-02", wage: 3_040_719, cpi: 105.58, realWage: 2_880_014 };

  it("compares nominal wage, prices, and real wage", () => {
    const end = { period: "2026-02", wage: 3_287_675, cpi: 110.5, realWage: 2_975_271 };
    expect(answerR04({ regionName: "Indonesia", start, end })).toBe(
      "Di Indonesia, upah nominal buruh naik 8,1% dari Februari 2024 ke Februari 2026. " +
        "Pada periode yang sama, harga (IHK) naik 4,7%. " +
        "Upah riil naik 3,3%: upah naik lebih cepat dari harga.",
    );
  });

  it("says when wages fall behind prices", () => {
    const end = { period: "2025-02", wage: 3_000_000, cpi: 108, realWage: 2_777_778 };
    expect(answerR04({ regionName: "Bali", start, end })).toContain("upah nominal buruh turun 1,3%");
    expect(answerR04({ regionName: "Bali", start, end })).toContain("upah tertinggal dari harga.");
  });

  it("says when there is not enough data", () => {
    expect(answerR04({ regionName: "Bali", start, end: null })).toBe(
      "Data upah dan harga Bali belum cukup untuk dibandingkan.",
    );
    expect(answerR04({ regionName: "Bali", start, end: start })).toBe(
      "Data upah dan harga Bali belum cukup untuk dibandingkan.",
    );
  });
});

describe("answerR05", () => {
  const base = {
    period: "2026-03",
    national: { share: 74.7, total: 669_235 },
    provinces: [
      { name: "Sulawesi Barat", share: 78.11 },
      { name: "Papua", share: 68.42 },
      { name: "Bali", share: 69.17 },
    ],
  };

  it("gives the national share, the range, and the national food inflation", () => {
    expect(answerR05({ ...base, selected: null, inflation: { regionName: "Indonesia", value: 3.34 } })).toBe(
      "Pada Maret 2026, makanan mencakup 74,70% dari garis kemiskinan nasional (Rp669.235 per kapita per bulan). " +
        "Porsi tertinggi ada di Sulawesi Barat (78,11%), terendah di Papua (68,42%). " +
        "Dalam 12 bulan sampai Maret 2026, harga kelompok makanan, minuman, dan tembakau di Indonesia naik 3,3%.",
    );
  });

  it("names the selected province, or says its data is missing", () => {
    const withBali = answerR05({ ...base, selected: { name: "Bali", share: 69.17 }, inflation: null });
    expect(withBali).toContain("Bali: 69,17%.");
    expect(withBali).not.toContain("Dalam 12 bulan");
    const missing = answerR05({ ...base, selected: { name: "Papua Selatan", share: null }, inflation: null });
    expect(missing).toContain("Data Papua Selatan untuk Maret 2026 tidak tersedia.");
  });

  it("says when the national line is missing", () => {
    expect(answerR05({ ...base, national: null, selected: null, inflation: null })).toBe(
      "Data garis kemiskinan nasional untuk Maret 2026 tidak tersedia.",
    );
  });
});

describe("answerR07", () => {
  const months = (values: [number, number][]) =>
    values.map(([rice, food], i) => ({ period: `2024-${String(i + 1).padStart(2, "0")}`, rice, food }));

  it("monthlyChangePairs pairs the month-to-month changes", () => {
    const pairs = monthlyChangePairs(
      months([
        [100, 100],
        [110, 102],
        [99, 102],
      ]),
    );
    expect(pairs).toHaveLength(2);
    expect(pairs[0].x).toBeCloseTo(10);
    expect(pairs[0].y).toBeCloseTo(2);
    expect(pairs[1].x).toBeCloseTo(-10);
    expect(pairs[1].y).toBeCloseTo(0);
  });

  it("gives both changes and the direction of the monthly moves", () => {
    const points = months([
      [100, 100],
      [102, 101],
      [101, 100.5],
      [104, 102],
      [103, 101.6],
      [106, 103],
    ]);
    const text = answerR07({ regionName: "Indonesia", national: true, points });
    expect(text).toContain(
      "Dari Januari 2024 ke Juni 2024, harga beras medium di penggilingan (nasional) naik 6,0%. " +
        "Indeks harga pangan Indonesia naik 3,0%.",
    );
    expect(text).toMatch(/cenderung searah, hubungannya kuat \(koefisien korelasi [01],\d{2}, 5 bulan\)\./);
    expect(text).not.toContain("hanya tersedia untuk tingkat nasional");
  });

  it("reminds that rice is national when a province is selected", () => {
    const points = months([
      [100, 100],
      [101, 102],
    ]);
    const text = answerR07({ regionName: "Bali", national: false, points });
    expect(text).toContain("Indeks harga pangan Bali naik 2,0%.");
    expect(text).not.toContain("koefisien"); // too few months for a correlation
    expect(text).toContain("Harga beras hanya tersedia untuk tingkat nasional.");
  });

  it("says when there is not enough data", () => {
    expect(answerR07({ regionName: "Bali", national: false, points: [] })).toBe(
      "Data harga beras dan harga pangan Bali belum cukup untuk dibandingkan.",
    );
  });
});
