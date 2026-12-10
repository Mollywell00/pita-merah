// Design tokens for /design-system, read from app/globals.css so the page never drifts from the CSS.
// The light values come from ":root", the dark values from ".dark". Pure functions.

export type TokenValues = Record<string, string>;

/** Custom properties of the first block that starts with `selector {`. Nested braces are not expected. */
export function readBlock(css: string, selector: string): TokenValues {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) return {};
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const withoutComments = body.replace(/\/\*[\s\S]*?\*\//g, "");
  const values: TokenValues = {};
  for (const match of withoutComments.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    values[match[1]] = match[2].trim();
  }
  return values;
}

export type Token = {
  name: string;
  /** What the token is for, in Indonesian. */
  role: string;
  light: string;
  /** null = the dark theme keeps the light value. */
  dark: string | null;
};

export type TokenGroup = { id: string; title: string; note?: string; tokens: Token[] };

type GroupSpec = { id: string; title: string; note?: string; tokens: readonly (readonly [string, string])[] };

export const TOKEN_GROUPS: readonly GroupSpec[] = [
  {
    id: "antarmuka",
    title: "Antarmuka",
    tokens: [
      ["background", "Latar halaman"],
      ["foreground", "Teks utama"],
      ["card", "Latar kartu"],
      ["muted-foreground", "Teks sekunder"],
      ["primary", "Tombol utama"],
      ["muted", "Latar lembut"],
      ["border", "Garis tepi tipis"],
      ["ring", "Cincin fokus"],
      ["destructive", "Galat"],
    ],
  },
  {
    id: "grafik",
    title: "Permukaan grafik",
    tokens: [
      ["viz-surface", "Permukaan grafik"],
      ["viz-grid", "Gridline"],
      ["viz-axis", "Garis sumbu"],
      ["viz-accent", "Aksen: provinsi pilihan"],
      ["viz-muted", "Provinsi lain (abu-abu)"],
      ["viz-context", "Konteks peta: negara tetangga"],
    ],
  },
  {
    id: "kategori",
    title: "Kategori",
    note: "Urutan tetap. Warna mengikuti entitas, bukan peringkat. Maksimal 8; scatter, bubble, dan peta maksimal 3.",
    tokens: [
      ["viz-1", "Slot 1, biru"],
      ["viz-2", "Slot 2, oranye"],
      ["viz-3", "Slot 3, aqua"],
      ["viz-4", "Slot 4, kuning"],
      ["viz-5", "Slot 5, magenta"],
      ["viz-6", "Slot 6, hijau"],
      ["viz-7", "Slot 7, ungu"],
      ["viz-8", "Slot 8, merah"],
    ],
  },
  {
    id: "sekuensial",
    title: "Sekuensial",
    note: "Satu hue biru, dari nilai rendah ke tinggi. Dipakai peta R8 dan R10, 5 kelas kuantil.",
    tokens: [
      ["viz-seq-1", "Kelas 1, terendah"],
      ["viz-seq-2", "Kelas 2"],
      ["viz-seq-3", "Kelas 3"],
      ["viz-seq-4", "Kelas 4"],
      ["viz-seq-5", "Kelas 5, tertinggi"],
    ],
  },
  {
    id: "status",
    title: "Status",
    note: "Hanya untuk arti baik atau buruk, selalu dengan ikon dan label. Tidak dipakai sebagai warna seri.",
    tokens: [
      ["status-good", "Baik"],
      ["status-warning", "Peringatan"],
      ["status-serious", "Serius"],
      ["status-critical", "Kritis"],
    ],
  },
  {
    id: "merek",
    title: "Merek",
    note: "Merah logo hanya untuk branding. Tidak dipakai di grafik.",
    tokens: [["brand", "Logo Benang Merah"]],
  },
];

/** The token groups with their light and dark values. Throws when a token is missing from the CSS. */
export function tokenGroups(css: string): TokenGroup[] {
  const light = readBlock(css, ":root");
  const dark = readBlock(css, ".dark");
  return TOKEN_GROUPS.map((group) => ({
    ...group,
    tokens: group.tokens.map(([name, role]) => {
      const value = light[name];
      if (value === undefined) throw new Error(`Token --${name} is missing from :root`);
      return { name, role, light: value, dark: dark[name] ?? null };
    }),
  }));
}
