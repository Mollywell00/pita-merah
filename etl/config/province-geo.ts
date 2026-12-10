// OpenStreetMap relation id of each province boundary (boundary=administrative, admin_level=4).
// Source of the ids: Wikidata property P402 on each province item (queried 2026-12-11).
// The four 2022 Papua provinces have no BPS code on Wikidata; they are matched by name with
// etl/config/regions.ts. BPS and Kemendagri codes differ for the new Papua provinces
// (e.g. Papua Selatan: BPS 9500, Kemendagri 93), so the map uses this table, not OSM codes.

export const OSM_ATTRIBUTION = "© kontributor OpenStreetMap";
export const OSM_LICENSE = "Open Database License (ODbL) 1.0";
export const OSM_LICENSE_URL = "https://www.openstreetmap.org/copyright";

/** BPS province code -> OSM relation id. */
export const PROVINCE_OSM_RELATIONS: Readonly<Record<string, number>> = {
  "1100": 2390836, // Aceh
  "1200": 2390843, // Sumatera Utara
  "1300": 2390841, // Sumatera Barat
  "1400": 2390840, // Riau
  "1500": 2390838, // Jambi
  "1600": 2390842, // Sumatera Selatan
  "1700": 2390837, // Bengkulu
  "1800": 2390839, // Lampung
  "1900": 3797243, // Kepulauan Bangka Belitung
  "2100": 3797244, // Kepulauan Riau
  "3100": 6362934, // DKI Jakarta
  "3200": 2388361, // Jawa Barat
  "3300": 2388357, // Jawa Tengah
  "3400": 5616105, // DI Yogyakarta
  "3500": 3438227, // Jawa Timur
  "3600": 2388356, // Banten
  "5100": 1615621, // Bali
  "5200": 1615622, // Nusa Tenggara Barat
  "5300": 2396778, // Nusa Tenggara Timur
  "6100": 2388616, // Kalimantan Barat
  "6200": 2388613, // Kalimantan Tengah
  "6300": 2388615, // Kalimantan Selatan
  "6400": 5449459, // Kalimantan Timur
  "6500": 5449460, // Kalimantan Utara
  "7100": 2388666, // Sulawesi Utara
  "7200": 2388664, // Sulawesi Tengah
  "7300": 2388667, // Sulawesi Selatan
  "7400": 2388668, // Sulawesi Tenggara
  "7500": 2388665, // Gorontalo
  "7600": 2388669, // Sulawesi Barat
  "8100": 2396795, // Maluku
  "8200": 2396796, // Maluku Utara
  "9100": 4521145, // Papua Barat
  "9200": 14905625, // Papua Barat Daya
  "9400": 4521144, // Papua
  "9500": 14309177, // Papua Selatan
  "9600": 14309178, // Papua Tengah
  "9700": 14309176, // Papua Pegunungan
};
