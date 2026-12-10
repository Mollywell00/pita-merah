// Tahap 2d: answer sentences of R8 and R10, ranks, and log ticks for the R9 bubble chart.

import { describe, expect, it } from "vitest";
import { logTicks } from "@/components/charts/scatter-plot";
import { answerR08, answerR10, rankOf } from "@/lib/answers";

const provinces = [
  { code: "3100", name: "DKI Jakarta", value: 367_700_000 },
  { code: "5100", name: "Bali", value: 72_700_000 },
  { code: "9500", name: "Papua Pegunungan", value: 19_100_000 },
];

describe("rankOf", () => {
  it("ranks from the highest value, null when the code is missing", () => {
    expect(rankOf(provinces, "3100")).toBe(1);
    expect(rankOf(provinces, "5100")).toBe(2);
    expect(rankOf(provinces, "1100")).toBeNull();
  });
});

describe("answerR10", () => {
  it("gives the gap between the highest and the lowest, and the national value", () => {
    expect(
      answerR10({ year: "2025", provinces, national: 83_700_000, selected: null, selectedName: "Indonesia" }),
    ).toBe(
      "Pada 2025, PDRB per kapita tertinggi ada di DKI Jakarta (Rp367,7 jt), sekitar 19,3 kali provinsi terendah, " +
        "Papua Pegunungan (Rp19,1 jt). Angka nasional: Rp83,7 jt.",
    );
  });

  it("names the selected province with its share of the national value and its rank", () => {
    const text = answerR10({
      year: "2025",
      provinces,
      national: 83_700_000,
      selected: "5100",
      selectedName: "Bali",
    });
    expect(text).toContain("Bali: Rp72,7 jt (87% dari angka nasional), peringkat 2 dari 3 provinsi.");
  });

  it("says when the selected province has no data", () => {
    const text = answerR10({
      year: "2025",
      provinces,
      national: null,
      selected: "1100",
      selectedName: "Aceh",
    });
    expect(text).toContain("Data Aceh untuk 2025 tidak tersedia.");
    expect(text).not.toContain("Angka nasional");
  });
});

describe("answerR08", () => {
  const kg = [
    { code: "9500", name: "Papua Selatan", value: 659.6 },
    { code: "5100", name: "Bali", value: 131.8 },
    { code: "3100", name: "DKI Jakarta", value: 0.1 },
  ];

  it("gives the highest, the lowest, the national value, and the selected province", () => {
    expect(
      answerR08({ year: "2025", provinces: kg, national: 211.7, selected: "5100", selectedName: "Bali" }),
    ).toBe(
      "Pada 2025, Papua Selatan menghasilkan padi terbanyak per penduduk: 659,6 kg per orang. " +
        "Terendah DKI Jakarta: 0,1 kg per orang. Angka nasional: 211,7 kg per orang. " +
        "Bali: 131,8 kg per orang, peringkat 2 dari 3 provinsi.",
    );
  });

  it("says when the data is incomplete", () => {
    expect(
      answerR08({ year: "2018", provinces: [], national: null, selected: null, selectedName: "Indonesia" }),
    ).toBe("Data produksi padi per penduduk 2018 belum lengkap.");
  });
});

describe("logTicks", () => {
  it("uses 1-2-5 steps inside the domain", () => {
    expect(logTicks([30, 600])).toEqual([50, 100, 200, 500]);
  });

  it("keeps only powers of ten when 1-2-5 gives too many ticks", () => {
    expect(logTicks([300_000, 300_000_000])).toEqual([1_000_000, 10_000_000, 100_000_000]);
  });
});
