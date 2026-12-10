// The 4 themes and their relations (docs/ALUR-KERJA.md § 5, docs/RELASI.md).

import type { RelationId, ThemeSlug } from "@/etl/lib/types";

export type Theme = {
  slug: ThemeSlug;
  title: string;
  description: string;
  relations: readonly RelationId[];
};

export const THEMES: readonly Theme[] = [
  {
    slug: "pasar-kerja",
    title: "Pasar kerja",
    description: "Pendidikan, pengangguran, upah, dan struktur umur penduduk.",
    relations: ["r02", "r12", "r13"],
  },
  {
    slug: "kesejahteraan",
    title: "Kesejahteraan",
    description:
      "Kemiskinan dan hubungannya dengan pendidikan, pekerjaan, pertanian, dan pertumbuhan ekonomi.",
    relations: ["r01", "r03", "r06", "r11"],
  },
  {
    slug: "daya-beli",
    title: "Daya beli",
    description: "Upah, harga, dan beban harga pangan bagi rumah tangga.",
    relations: ["r04", "r05", "r07"],
  },
  {
    slug: "ekonomi-daerah",
    title: "Ekonomi daerah",
    description: "Produksi padi, pariwisata, dan kemakmuran antar provinsi.",
    relations: ["r08", "r09", "r10"],
  },
];

export function findTheme(slug: string): Theme | undefined {
  return THEMES.find((theme) => theme.slug === slug);
}
