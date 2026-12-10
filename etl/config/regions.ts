// Master list of regions. Codes come from BPS `vervar` values (see tests/fixtures/bps).
// Display names always come from this file, never from BPS labels.

export type Region = {
  code: string;
  name: string;
  slug: string;
};

export const NATIONAL_CODE = "9999";

export const NATIONAL: Region = { code: NATIONAL_CODE, name: "Indonesia", slug: "indonesia" };

export const PROVINCES: readonly Region[] = [
  { code: "1100", name: "Aceh", slug: "aceh" },
  { code: "1200", name: "Sumatera Utara", slug: "sumatera-utara" },
  { code: "1300", name: "Sumatera Barat", slug: "sumatera-barat" },
  { code: "1400", name: "Riau", slug: "riau" },
  { code: "1500", name: "Jambi", slug: "jambi" },
  { code: "1600", name: "Sumatera Selatan", slug: "sumatera-selatan" },
  { code: "1700", name: "Bengkulu", slug: "bengkulu" },
  { code: "1800", name: "Lampung", slug: "lampung" },
  { code: "1900", name: "Kepulauan Bangka Belitung", slug: "kepulauan-bangka-belitung" },
  { code: "2100", name: "Kepulauan Riau", slug: "kepulauan-riau" },
  { code: "3100", name: "DKI Jakarta", slug: "dki-jakarta" },
  { code: "3200", name: "Jawa Barat", slug: "jawa-barat" },
  { code: "3300", name: "Jawa Tengah", slug: "jawa-tengah" },
  { code: "3400", name: "DI Yogyakarta", slug: "di-yogyakarta" },
  { code: "3500", name: "Jawa Timur", slug: "jawa-timur" },
  { code: "3600", name: "Banten", slug: "banten" },
  { code: "5100", name: "Bali", slug: "bali" },
  { code: "5200", name: "Nusa Tenggara Barat", slug: "nusa-tenggara-barat" },
  { code: "5300", name: "Nusa Tenggara Timur", slug: "nusa-tenggara-timur" },
  { code: "6100", name: "Kalimantan Barat", slug: "kalimantan-barat" },
  { code: "6200", name: "Kalimantan Tengah", slug: "kalimantan-tengah" },
  { code: "6300", name: "Kalimantan Selatan", slug: "kalimantan-selatan" },
  { code: "6400", name: "Kalimantan Timur", slug: "kalimantan-timur" },
  { code: "6500", name: "Kalimantan Utara", slug: "kalimantan-utara" },
  { code: "7100", name: "Sulawesi Utara", slug: "sulawesi-utara" },
  { code: "7200", name: "Sulawesi Tengah", slug: "sulawesi-tengah" },
  { code: "7300", name: "Sulawesi Selatan", slug: "sulawesi-selatan" },
  { code: "7400", name: "Sulawesi Tenggara", slug: "sulawesi-tenggara" },
  { code: "7500", name: "Gorontalo", slug: "gorontalo" },
  { code: "7600", name: "Sulawesi Barat", slug: "sulawesi-barat" },
  { code: "8100", name: "Maluku", slug: "maluku" },
  { code: "8200", name: "Maluku Utara", slug: "maluku-utara" },
  { code: "9100", name: "Papua Barat", slug: "papua-barat" },
  { code: "9200", name: "Papua Barat Daya", slug: "papua-barat-daya" },
  { code: "9400", name: "Papua", slug: "papua" },
  { code: "9500", name: "Papua Selatan", slug: "papua-selatan" },
  { code: "9600", name: "Papua Tengah", slug: "papua-tengah" },
  { code: "9700", name: "Papua Pegunungan", slug: "papua-pegunungan" },
];

// Provinces created by the 2022 Papua split. They have no data before 2022.
export const PAPUA_SPLIT_CODES: readonly string[] = ["9200", "9500", "9600", "9700"];
export const PAPUA_SPLIT_YEAR = 2022;

const byCode = new Map<string, Region>([NATIONAL, ...PROVINCES].map((region) => [region.code, region]));

export function findRegion(code: string): Region | undefined {
  return byCode.get(code);
}
