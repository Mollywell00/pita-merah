import { describe, expect, it } from "vitest";
import type { CsvData } from "@/lib/csv";
import { exportFileName, slugify } from "@/lib/export-filename";

const HEADER = ["kode_wilayah", "wilayah", "periode", "nilai"];

function csv(rows: [string, string][]): CsvData {
  return { header: HEADER, rows: rows.map(([code, period]) => [code, "nama", period, 1]) };
}

const ALL_PROVINCES = ["1100", "1200", "3200", "3300", "9500"];

describe("slugify", () => {
  it("lowercases, drops accents and symbols, and joins words with hyphens", () => {
    expect(slugify("Nilai Tukar Petani & Kemiskinan Desa")).toBe("nilai-tukar-petani-kemiskinan-desa");
    expect(slugify("  Daya Beli (Rumah Tangga)  ")).toBe("daya-beli-rumah-tangga");
    expect(slugify("Agu 2025")).toBe("agu-2025");
    expect(slugify("Ékonomi")).toBe("ekonomi");
  });
});

describe("exportFileName", () => {
  it("names a national file", () => {
    expect(exportFileName("r02", "Pendidikan dan Pengangguran", csv([["9999", "2025"]]))).toBe(
      "benang-merah_r02_pendidikan-dan-pengangguran_indonesia_2025",
    );
  });

  it("names one province, with and without the national row", () => {
    expect(exportFileName("r04", "Upah dan Harga", csv([["3200", "2025-02"]]))).toBe(
      "benang-merah_r04_upah-dan-harga_jawa-barat_feb-2025",
    );
    expect(
      exportFileName(
        "r04",
        "Upah dan Harga",
        csv([
          ["9999", "2024-02"],
          ["3200", "2026-02"],
          ["3200", "2025-08"],
        ]),
      ),
    ).toBe("benang-merah_r04_upah-dan-harga_jawa-barat-dan-indonesia_feb-2024-sampai-feb-2026");
  });

  it("counts provinces when the file holds many", () => {
    const rows = ALL_PROVINCES.map((code): [string, string] => [code, "2025"]);
    expect(exportFileName("r01", "Pendidikan dan Kemiskinan", csv([["9999", "2025"], ...rows]))).toBe(
      "benang-merah_r01_pendidikan-dan-kemiskinan_5-provinsi-dan-indonesia_2025",
    );
    expect(exportFileName("r10", "Kemakmuran", csv(rows))).toBe(
      "benang-merah_r10_kemakmuran_5-provinsi_2025",
    );
  });

  it("names a year range from the oldest to the newest period", () => {
    expect(
      exportFileName(
        "r09",
        "Pariwisata",
        csv([
          ["9999", "2025"],
          ["9999", "2019"],
          ["9999", "2021"],
        ]),
      ),
    ).toBe("benang-merah_r09_pariwisata_indonesia_2019-sampai-2025");
  });

  it("leaves out scope and period when the file has no such column or no rows", () => {
    expect(exportFileName("r05", "Daya Beli", { header: ["nilai"], rows: [[1]] })).toBe(
      "benang-merah_r05_daya-beli",
    );
    expect(exportFileName("r05", "Daya Beli", { header: HEADER, rows: [] })).toBe(
      "benang-merah_r05_daya-beli",
    );
  });
});
