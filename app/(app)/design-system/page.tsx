import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { FactTile } from "@/components/dashboard/story";
import { HeadlineCard } from "@/components/province/province-sections";
import { R10Card } from "@/components/relation/cards/r10-card";
import { R12Card } from "@/components/relation/cards/r12-card";
import { DataTable } from "@/components/relation/data-table";
import { SmoothScroll } from "@/components/shell/smooth-scroll";
import { Button } from "@/components/ui/button";
import { NATIONAL_CODE } from "@/etl/config/regions";
import { themePreviews } from "@/lib/dashboard-story";
import { getRelation } from "@/lib/data";
import { regionName } from "@/components/relation/cards/province-scatter";
import { type Token, tokenGroups } from "@/lib/design-tokens";
import { DEFAULT_FILTERS } from "@/lib/filters";
import {
  EMPTY_VALUE,
  formatDate,
  formatNumber,
  formatPercent,
  formatPeriod,
  formatRupiahCompact,
} from "@/lib/format";

export const metadata: Metadata = {
  title: "Design system",
  description:
    "Standar tampilan Benang Merah: warna, tipografi, komponen, dan aturan grafik, dengan contoh langsung.",
};

const SECTIONS = [
  { id: "prinsip", label: "Prinsip" },
  { id: "warna", label: "Warna" },
  { id: "tipografi", label: "Tipografi" },
  { id: "ruang", label: "Spasi dan bentuk" },
  { id: "komponen", label: "Komponen" },
  { id: "format", label: "Format angka" },
  { id: "grafik", label: "Aturan grafik" },
  { id: "contoh", label: "Contoh langsung" },
] as const;

const PRINCIPLES = [
  "Setiap angka menampilkan satuan, periode, dan sumber.",
  "Data kosong tampil sebagai “—” dengan keterangan “Data tidak tersedia”, tidak pernah 0.",
  "Setiap grafik punya tabel kembar dengan angka yang sama.",
  "Hubungan antar data tidak disebut sebab-akibat.",
  "Target aksesibilitas WCAG 2.2 AA: kontras cukup, bisa dipakai dengan keyboard, fokus selalu terlihat.",
  "Mode gelap memakai nilai warna sendiri, bukan warna terang yang dibalik.",
];

const TYPE_SCALE = [
  {
    className: "text-display font-semibold tracking-tight",
    label: "Display · 48 px",
    sample: "Benang Merah",
  },
  {
    className: "text-heading font-semibold tracking-tight",
    label: "Judul halaman · 32 px",
    sample: "Daya beli",
  },
  {
    className: "text-2xl font-semibold tracking-tight",
    label: "Judul bagian, angka utama · 24 px",
    sample: "Sekolah",
  },
  {
    className: "text-card-title font-semibold tracking-tight",
    label: "Judul kartu (pertanyaan) · 20 px",
    sample: "Apakah upah naik lebih cepat dari harga?",
  },
  {
    className: "text-base",
    label: "Isi teks, kalimat jawaban · 16 px",
    sample: "Kalimat jawaban dibuat otomatis dari data.",
  },
  { className: "text-sm", label: "Teks kecil, tabel · 14 px", sample: "Lihat grafik lengkap" },
  {
    className: "text-xs text-muted-foreground",
    label: "Sumber, label sumbu · 12 px",
    sample: "Sumber: BPS, nama data (var)",
  },
];

const SPACING = [4, 8, 12, 16, 24, 32, 48];
// Data-table example: R1 in 2021, before the Papua split, so Papua Selatan has no value.
const SAMPLE_YEAR = "2021";
const SAMPLE_REGIONS = [NATIONAL_CODE, "9400", "9500"];
const RADII = [
  { className: "rounded-sm", label: "sm" },
  { className: "rounded-md", label: "md" },
  { className: "rounded-lg", label: "lg · kartu" },
  { className: "rounded-full", label: "penuh · penanda" },
];

const CHART_RULES = [
  "Tidak ada grafik dengan 2 sumbu Y. Pakai 2 grafik kecil atau indeks (= 100).",
  "38 provinsi tidak diberi 38 warna. Provinsi pilihan biru, sisanya abu-abu.",
  "Warna mengikuti entitas, bukan peringkat. Filter tidak mengubah warna entitas.",
  "Besar-kecil nilai memakai satu hue biru, dari terang ke gelap. Tidak memakai warna pelangi.",
  "Tooltip muncul saat hover dan saat fokus keyboard. Area hover minimal 24 px.",
  "Grafik batang mulai dari nol. Garis 2 px, marker minimal 8 px, ujung batang membulat 4 px.",
  "Gridline dan sumbu memakai garis tipis solid. Label langsung hanya di titik penting.",
  "Teks memakai warna teks, bukan warna seri.",
  "Setiap peta didampingi daftar peringkat. Peta dimuat saat terlihat.",
  "Saat data berganti, data lama tampil redup. Tidak ada skeleton berkedip.",
];

const CHART_FORMS = [
  { relations: "R1, R6, R9, R11", form: "Scatter atau bubble", color: "Emphasis" },
  { relations: "R2, R12", form: "Bar horizontal, urutan jenjang alami", color: "1 warna" },
  { relations: "R3", form: "2 line chart kecil, sumbu waktu sama", color: "1 warna per grafik" },
  { relations: "R4, R7", form: "Line chart, 1 satuan atau indeks", color: "2 kategori" },
  { relations: "R5", form: "Stacked bar 100%", color: "2 kategori" },
  { relations: "R8, R10", form: "Peta choropleth + daftar peringkat", color: "Sekuensial, 5 kelas" },
  { relations: "R13", form: "Piramida penduduk + bar", color: "2 kategori" },
  {
    relations: "Profil, bandingkan",
    form: "Strip titik 38 provinsi, garis = Indonesia",
    color: "Emphasis atau A/B",
  },
];

const FORMAT_EXAMPLES = [
  { data: "Ribuan", value: formatNumber(1234567), wrong: "1,234,567" },
  { data: "Persen", value: formatPercent(4.7), wrong: "4.7%" },
  { data: "Rupiah ringkas", value: formatRupiahCompact(3200000), wrong: "Rp3200000" },
  { data: "Bulan", value: formatPeriod("2026-11"), wrong: "11/2026" },
  { data: "Triwulan", value: formatPeriod("2026-Q3"), wrong: "2026-Q3" },
  { data: "Semester", value: formatPeriod("2026-S1", "long"), wrong: "2026-S1" },
  { data: "Tanggal", value: formatDate("2026-12-10"), wrong: "2026-12-10" },
  { data: "Data kosong", value: `${EMPTY_VALUE} + “Data tidak tersedia”`, wrong: "0" },
];

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-judul`} className="flex scroll-mt-24 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-judul`} className="text-2xl font-semibold tracking-tight">
          {title}
        </h2>
        {intro && <p className="max-w-prose text-sm text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

/** One color chip on a fixed surface, so the light and dark values show in any page theme. */
function Chip({ value, surface, label }: { value: string; surface: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="rounded-md p-1.5" style={{ background: surface }}>
        <div
          className="size-10 rounded-sm"
          style={{ background: value, boxShadow: "inset 0 0 0 1px rgba(128, 128, 128, 0.35)" }}
          role="img"
          aria-label={`${label}: ${value}`}
        />
      </div>
    </div>
  );
}

function Swatch({ token }: { token: Token }) {
  const dark = token.dark ?? token.light;
  return (
    <li className="flex items-center gap-3 rounded-md border bg-card p-3" data-token={token.name}>
      <div className="flex gap-1.5">
        <Chip value={token.light} surface="#ffffff" label="Terang" />
        <Chip value={dark} surface="#191919" label="Gelap" />
      </div>
      <div className="flex min-w-0 flex-col gap-0.5 text-xs">
        <p className="text-sm font-medium">{token.role}</p>
        <code className="font-mono text-muted-foreground">--{token.name}</code>
        <p className="text-muted-foreground tabular">
          {token.light} · {token.dark === null ? "sama di mode gelap" : token.dark}
        </p>
      </div>
    </li>
  );
}

// Design system: the tokens and rules of the UI, with live components that use real data.
// The colors are read from app/globals.css at build time, so this page shows what the CSS defines.
export default function DesignSystemPage() {
  const groups = tokenGroups(readFileSync(join(process.cwd(), "app", "globals.css"), "utf8"));
  const tile = themePreviews(getRelation)["daya-beli"];
  const sampleRows = SAMPLE_REGIONS.map((code) => {
    const values = getRelation("r01").rows.find(
      (row) => row.region === code && row.period === SAMPLE_YEAR,
    )?.values;
    const cell = (key: string, decimals: number) => {
      const value = values?.[key] ?? null;
      return value === null ? null : formatNumber(value, decimals);
    };
    return {
      key: code,
      cells: { region: regionName(code), schooling: cell("schooling", 2), poverty: cell("poverty", 2) },
    };
  });

  return (
    <div className="flex flex-col gap-12">
      <SmoothScroll />
      <div className="flex flex-col gap-2">
        <h1 className="text-heading font-semibold tracking-tight">Design system</h1>
        <p className="max-w-prose text-muted-foreground">
          Standar tampilan Benang Merah: warna, tipografi, komponen, dan aturan grafik. Contoh di halaman ini
          memakai komponen dan data yang sama dengan halaman lain.
        </p>
        <nav aria-label="Di halaman ini" className="pt-2">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="underline underline-offset-4 hover:text-muted-foreground"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <Section id="prinsip" title="Prinsip">
        <ul className="flex max-w-prose list-disc flex-col gap-1 pl-5 text-sm">
          {PRINCIPLES.map((principle) => (
            <li key={principle}>{principle}</li>
          ))}
        </ul>
      </Section>

      <Section
        id="warna"
        title="Warna"
        intro="Setiap token punya nilai terang dan gelap. Kotak kiri tampil di permukaan terang, kotak kanan di permukaan gelap. Palet grafik divalidasi untuk buta warna dan kontras."
      >
        <div className="flex flex-col gap-8">
          {groups.map((group) => (
            <div key={group.id} className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <h3 className="font-semibold">{group.title}</h3>
                {group.note && <p className="max-w-prose text-sm text-muted-foreground">{group.note}</p>}
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.tokens.map((token) => (
                  <Swatch key={token.name} token={token} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section
        id="tipografi"
        title="Tipografi"
        intro="IBM Plex Sans untuk semua teks dan angka. Angka rata kolom (tabular-nums) hanya di tabel dan label sumbu, tidak di angka utama."
      >
        <ul className="flex flex-col divide-y rounded-lg border bg-card">
          {TYPE_SCALE.map((style) => (
            <li key={style.label} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:gap-6">
              <p className="w-56 shrink-0 text-xs text-muted-foreground">{style.label}</p>
              <p className={style.className}>{style.sample}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="ruang"
        title="Spasi dan bentuk"
        intro="Spasi memakai kelipatan 4 px. Grid 12 kolom, lebar maksimal 1440 px; kartu selebar 1/3, 1/2, atau penuh. Breakpoint 640, 768, 1024, dan 1280 px. Pemisah memakai garis tipis, bukan bayangan."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <ul className="flex flex-col gap-2 rounded-lg border bg-card p-4" aria-label="Skala spasi">
            {SPACING.map((size) => (
              <li key={size} className="flex items-center gap-3 text-xs">
                <span className="w-12 text-muted-foreground tabular">{size} px</span>
                <span className="h-3 rounded-sm bg-primary" style={{ width: size * 2 }} aria-hidden />
              </li>
            ))}
          </ul>
          <ul
            className="flex flex-wrap items-end gap-4 rounded-lg border bg-card p-4"
            aria-label="Sudut membulat"
          >
            {RADII.map((radius) => (
              <li
                key={radius.label}
                className="flex flex-col items-center gap-2 text-xs text-muted-foreground"
              >
                <span
                  className={`size-14 border-2 border-foreground/40 bg-muted ${radius.className}`}
                  aria-hidden
                />
                {radius.label}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section id="komponen" title="Komponen">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:p-6">
            <h3 className="font-semibold">Tombol dan tautan</h3>
            <p className="text-sm text-muted-foreground">
              Satu tombol utama per layar. Tautan di dalam teks selalu bergaris bawah.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button>
                Buka dashboard
                <ArrowRight aria-hidden />
              </Button>
              <Button variant="outline">Tukar provinsi</Button>
              <Button variant="secondary">Tabel</Button>
              <Button variant="ghost">Batal</Button>
            </div>
            <p className="text-sm">
              Contoh tautan:{" "}
              <Link href="/metodologi" className="underline underline-offset-4 hover:text-muted-foreground">
                Metodologi
              </Link>
            </p>
          </div>
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:p-6">
            <h3 className="font-semibold">Kotak angka</h3>
            <p className="text-sm text-muted-foreground">
              Label, angka, lalu wilayah, periode, dan satuan. Dipakai di dashboard dan landing page.
            </p>
            <ul>
              <FactTile fact={tile} region={NATIONAL_CODE} year={null} />
            </ul>
          </div>
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:p-6 lg:col-span-2">
            <h3 className="font-semibold">Tabel kembar dan data kosong</h3>
            <p className="text-sm text-muted-foreground">
              Kolom angka rata kanan dengan angka rata kolom. Data kosong tampil “—”, pembaca layar mendengar
              “Data tidak tersedia”.
            </p>
            <DataTable
              caption={`Contoh tabel: rata-rata lama sekolah dan penduduk miskin, ${SAMPLE_YEAR}`}
              columns={[
                { key: "region", label: "Wilayah" },
                { key: "schooling", label: "Rata-rata lama sekolah (tahun)", numeric: true },
                { key: "poverty", label: "Penduduk miskin (persen)", numeric: true },
              ]}
              rows={sampleRows}
            />
            <p className="text-xs text-muted-foreground">
              Sumber: BPS (var 1429, var 192), {SAMPLE_YEAR}. Papua Selatan baru dibentuk pada 2022, jadi
              belum punya angka untuk {SAMPLE_YEAR}.
            </p>
          </div>
        </div>
      </Section>

      <Section
        id="format"
        title="Format angka"
        intro="Semua angka memakai format Indonesia dari lib/format.ts. Contoh di bawah dihasilkan oleh fungsi yang sama."
      >
        <div className="rounded-lg border bg-card p-4 sm:p-6">
          <DataTable
            caption="Format angka dan tanggal: format yang dipakai dan format yang dihindari"
            columns={[
              { key: "data", label: "Data" },
              { key: "value", label: "Format dipakai" },
              { key: "wrong", label: "Dihindari" },
            ]}
            rows={FORMAT_EXAMPLES.map((example) => ({
              key: example.data,
              cells: { data: example.data, value: example.value, wrong: example.wrong },
            }))}
          />
        </div>
      </Section>

      <Section id="grafik" title="Aturan grafik">
        <div className="grid gap-6 lg:grid-cols-2">
          <ol className="flex list-decimal flex-col gap-1 rounded-lg border bg-card p-4 pl-9 text-sm sm:p-6 sm:pl-11">
            {CHART_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
          <div className="rounded-lg border bg-card p-4 sm:p-6">
            <DataTable
              caption="Bentuk grafik dan jenis warna per relasi"
              columns={[
                { key: "relations", label: "Relasi" },
                { key: "form", label: "Bentuk" },
                { key: "color", label: "Warna" },
              ]}
              rows={CHART_FORMS.map((row) => ({
                key: row.relations,
                cells: { relations: row.relations, form: row.form, color: row.color },
              }))}
            />
          </div>
        </div>
      </Section>

      <Section
        id="contoh"
        title="Contoh langsung"
        intro="Komponen asli dengan data terbaru. Urutan isi kartu relasi: pertanyaan, jawaban, grafik dan tabel kembar, sumber, lalu aksi unduh."
      >
        <div className="grid grid-cols-12 gap-6">
          <R12Card filters={DEFAULT_FILTERS} className="col-span-12 lg:col-span-6" />
          <HeadlineCard id="r13" codes={["3200"]} year={null} />
          <R10Card filters={DEFAULT_FILTERS} className="col-span-12" />
        </div>
        <p className="text-xs text-muted-foreground">
          Kartu R12: bar horizontal satu warna. Kartu R13 dari profil provinsi: strip titik dengan Jawa Barat
          sebagai emphasis. Kartu R10: peta choropleth sekuensial dengan daftar peringkat, data nasional tanpa
          provinsi disorot. Data per {formatDate(getRelation("r10").generatedAt)}.
        </p>
      </Section>
    </div>
  );
}
