import {
  ArrowRight,
  Database,
  Download,
  FileCheck,
  GitCompareArrows,
  LayoutGrid,
  MapPin,
  MonitorSmartphone,
  Table2,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { sourceText } from "@/components/dashboard/story";
import { WaveBackground } from "@/components/landing/wave-background";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteLogo } from "@/components/shell/site-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { findRelation } from "@/etl/relations/registry";
import { themePreviews } from "@/lib/dashboard-story";
import { getIndicatorCatalog, getMeta, getRelation } from "@/lib/data";
import { formatDate, formatMeasure, formatPeriod } from "@/lib/format";
import { PLACEHOLDERS, SITE_CREATOR, SOURCE_CODE_URL } from "@/lib/site";
import { THEMES } from "@/lib/themes";

export const metadata: Metadata = {
  description:
    "Temukan hubungan antar data BPS: pendidikan, pekerjaan, upah, harga, dan ekonomi daerah. 13 relasi dalam 4 tema, untuk 38 provinsi.",
};

const LINK = "underline underline-offset-4 hover:text-muted-foreground";

const FEATURES = [
  {
    icon: LayoutGrid,
    title: "13 relasi dalam 4 tema",
    text: "Setiap relasi menjawab satu pertanyaan, misalnya hubungan lama sekolah dengan kemiskinan.",
    href: "/dashboard",
    cta: "Buka dashboard",
  },
  {
    icon: MapPin,
    title: "Profil 38 provinsi",
    text: "Angka utama satu provinsi, lengkap dengan peringkat dan angka nasional.",
    href: "/provinsi",
    cta: "Pilih provinsi",
  },
  {
    icon: GitCompareArrows,
    title: "Bandingkan 2 provinsi",
    text: "Dua provinsi berdampingan, di setiap angka utama.",
    href: "/bandingkan",
    cta: "Bandingkan provinsi",
  },
  {
    icon: Download,
    title: "Unduh PNG dan CSV",
    text: "Setiap grafik bisa diunduh sebagai gambar, dan datanya sebagai CSV.",
    href: "/tema/kesejahteraan",
    cta: "Coba di tema Kesejahteraan",
  },
  {
    icon: Table2,
    title: "Tabel di setiap grafik",
    text: "Setiap grafik punya tabel dengan angka yang sama, juga untuk pembaca layar.",
    href: "/tema/daya-beli",
    cta: "Coba di tema Daya beli",
  },
  {
    icon: MonitorSmartphone,
    title: "Ponsel dan mode gelap",
    text: "Semua halaman bisa dipakai di layar kecil, dengan mode terang dan gelap.",
    href: "/dashboard",
    cta: "Buka dashboard",
  },
];

const STEPS = [
  {
    icon: Database,
    title: "Ambil",
    text: "Program pengolah (ETL) mengambil data dari API BPS. Browser Anda tidak pernah memanggil API BPS.",
  },
  {
    icon: FileCheck,
    title: "Olah dan periksa",
    text: "Data diseragamkan, diperiksa kualitasnya, lalu 13 relasi dihitung. Data yang gagal diperiksa tidak dipakai.",
  },
  {
    icon: LayoutGrid,
    title: "Tampilkan",
    text: "Website hanya membaca hasil olahan. Setiap angka menampilkan satuan, periode, dan sumber.",
  },
];

const STACK = [
  { name: "Next.js dan React", use: "halaman dan rendering" },
  { name: "TypeScript", use: "kode dengan tipe ketat" },
  { name: "Tailwind CSS dan Radix UI", use: "tampilan dan komponen yang aksesibel" },
  { name: "visx", use: "grafik" },
  { name: "Zod", use: "validasi data hasil ETL" },
  { name: "Vitest, Playwright, dan axe", use: "unit test, uji browser, dan uji aksesibilitas" },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-judul`} className="flex scroll-mt-8 flex-col gap-6">
      <h2 id={`${id}-judul`} className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A creator value, or a visible placeholder when it is not filled in yet (lib/site.ts). */
function Filled({ value, placeholder, href }: { value: string | null; placeholder: string; href?: string }) {
  if (value === null) return <span className="text-muted-foreground italic">{placeholder}</span>;
  return href ? (
    <a href={href} className={LINK}>
      {value}
    </a>
  ) : (
    <>{value}</>
  );
}

// Landing page: what Benang Merah is and how it works (docs/ALUR-KERJA.md § 5, Tahap 4).
export default function HomePage() {
  const meta = getMeta();
  const catalog = getIndicatorCatalog();
  const newestRelease = catalog.find((row) => row.releasedAt !== null)?.releasedAt ?? null;
  const previews = themePreviews(getRelation);
  const relationCount = THEMES.flatMap((theme) => theme.relations).length;

  return (
    // isolate: the waves sit behind the content of this page, above the body background.
    // overflow-x-clip: the full-width wave band never makes the page scroll sideways.
    <div className="relative isolate flex flex-1 flex-col overflow-x-clip">
      <header className="mx-auto flex w-full max-w-page items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <SiteLogo />
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="text-sm font-medium underline-offset-4 hover:underline">
            Dashboard
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main
        data-reveal-root
        className="mx-auto flex w-full max-w-page flex-1 flex-col gap-20 px-4 pt-12 pb-20 sm:px-6 lg:px-8"
      >
        <div className="relative flex flex-col gap-6 pb-40">
          <h1 className="text-display font-semibold tracking-tight">Benang Merah</h1>
          <p className="max-w-2xl text-xl">Temukan hubungan antar data statistik Indonesia.</p>
          <p className="max-w-2xl text-lg text-muted-foreground">
            Pendidikan, pekerjaan, upah, harga, dan ekonomi daerah, dalam {relationCount} relasi dan{" "}
            {THEMES.length} tema, untuk 38 provinsi. Semua data dari Badan Pusat Statistik (BPS).
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Button asChild size="lg">
              <Link href="/dashboard">
                Buka dashboard
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Link href="/provinsi" className={`text-sm ${LINK}`}>
              Lihat profil provinsi
            </Link>
          </div>
          <WaveBackground />
        </div>

        <Section id="masalah" title="Datanya ada, hubungannya sulit dilihat">
          <div className="flex max-w-prose flex-col gap-3 text-muted-foreground">
            <p>
              BPS menerbitkan angka kemiskinan, upah, harga, dan produksi di tabel yang berbeda. Setiap tabel
              punya periode, satuan, dan kode wilayah sendiri.
            </p>
            <p>
              Untuk melihat apakah dua angka bergerak bersama, Anda harus mencari kedua tabel, menyamakan
              periodenya, lalu menghitung sendiri. Benang Merah melakukan langkah itu untuk Anda.
            </p>
          </div>
        </Section>

        <Section id="fitur" title="Apa yang bisa Anda lakukan">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <li
                key={feature.title}
                className="flex flex-col gap-2 spotlight-card rounded-lg border bg-card p-5"
              >
                <feature.icon className="size-5 text-muted-foreground" aria-hidden />
                <h3 className="font-semibold">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.text}</p>
                <Link href={feature.href} className={`mt-auto w-fit text-sm ${LINK}`}>
                  {feature.cta}
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="pratinjau" title="Sekilas setiap tema">
          <p className="max-w-prose text-muted-foreground">
            Satu angka nasional terbaru dari setiap tema. Buka tema untuk melihat grafik dan per provinsi.
          </p>
          <ul className="grid gap-4 md:grid-cols-2">
            {THEMES.map((theme) => {
              const fact = previews[theme.slug];
              return (
                <li
                  key={theme.slug}
                  className="flex flex-col gap-4 spotlight-card rounded-lg border bg-card p-5 sm:p-6"
                >
                  <div className="flex flex-col gap-1">
                    <h3 className="text-lg font-semibold">{theme.title}</h3>
                    <p className="text-sm text-muted-foreground">{theme.description}</p>
                  </div>
                  <div className="flex flex-col gap-0.5" data-preview={theme.slug}>
                    <p className="text-sm font-medium">{fact.label}</p>
                    <p className="text-3xl font-semibold tracking-tight">
                      {fact.value === null
                        ? "—"
                        : formatMeasure(fact.value, fact.unit, { decimals: fact.decimals })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Indonesia · {fact.period === null ? "—" : formatPeriod(fact.period)} · {fact.unitLabel}
                    </p>
                    <p className="text-xs text-muted-foreground">Sumber: {sourceText([fact])}</p>
                  </div>
                  <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                    {theme.relations.map((id) => (
                      <li key={id}>{findRelation(id).question}</li>
                    ))}
                  </ul>
                  <Link href={`/tema/${theme.slug}`} className={`mt-auto w-fit text-sm font-medium ${LINK}`}>
                    Buka tema {theme.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>

        <Section id="cara-kerja" title="Cara kerja">
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="flex flex-col gap-2 spotlight-card rounded-lg border bg-card p-5"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="flex size-7 items-center justify-center rounded-full border text-sm font-semibold tabular"
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                  <step.icon className="size-4 text-muted-foreground" aria-hidden />
                </div>
                <h3 className="font-semibold">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="text-sm">
            Rumus setiap relasi dan catatan data ada di{" "}
            <Link href="/metodologi" className={LINK}>
              Metodologi
            </Link>
            .
          </p>
        </Section>

        <Section id="transparansi" title="Transparansi data">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1 spotlight-card rounded-lg border bg-card p-5">
              <dt className="text-sm text-muted-foreground">Sumber</dt>
              <dd className="text-2xl font-semibold tracking-tight">{catalog.length} data BPS</dd>
            </div>
            <div className="flex flex-col gap-1 spotlight-card rounded-lg border bg-card p-5">
              <dt className="text-sm text-muted-foreground">Data terakhir diolah</dt>
              <dd className="text-2xl font-semibold tracking-tight">{formatDate(meta.generatedAt)}</dd>
            </div>
            <div className="flex flex-col gap-1 spotlight-card rounded-lg border bg-card p-5">
              <dt className="text-sm text-muted-foreground">Pembaruan BPS terbaru</dt>
              <dd className="text-2xl font-semibold tracking-tight">{formatDate(newestRelease)}</dd>
            </div>
          </dl>
          <div className="flex max-w-prose flex-col gap-3 text-sm">
            <p>
              <span className="font-medium">Bukan layanan resmi BPS.</span> Benang Merah mengolah data publik
              BPS. Angka bisa berbeda dengan publikasi lama, karena BPS dapat merevisi angka.
            </p>
            <p>
              Hubungan antar data bukan sebab-akibat. Dua angka yang bergerak bersama belum tentu saling
              memengaruhi.
            </p>
            <p>
              Daftar semua data dan tanggal pembaruannya ada di{" "}
              <Link href="/kalender" className={LINK}>
                Kalender rilis
              </Link>
              .
            </p>
          </div>
        </Section>

        <Section id="teknologi" title="Dibangun dengan">
          <ul className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            {STACK.map((item) => (
              <li key={item.name}>
                <span className="font-medium">{item.name}</span>
                <span className="text-muted-foreground"> · {item.use}</span>
              </li>
            ))}
          </ul>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <li>
              <Link href="/design-system" className={LINK}>
                Lihat design system
              </Link>
            </li>
            <li>
              Kode sumber:{" "}
              <Filled
                value={SOURCE_CODE_URL}
                placeholder={PLACEHOLDERS.sourceCode}
                href={SOURCE_CODE_URL ?? undefined}
              />
            </li>
          </ul>
        </Section>

        <Section id="pembuat" title="Pembuat">
          <div className="flex flex-col gap-1">
            <p className="text-lg font-semibold">
              <Filled value={SITE_CREATOR.name} placeholder={PLACEHOLDERS.name} />
            </p>
            <p className="text-muted-foreground">
              <Filled value={SITE_CREATOR.role} placeholder={PLACEHOLDERS.role} />
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <li>
              Kontak:{" "}
              <Filled
                value={SITE_CREATOR.email}
                placeholder={PLACEHOLDERS.email}
                href={SITE_CREATOR.email ? `mailto:${SITE_CREATOR.email}` : undefined}
              />
            </li>
            <li>
              Portofolio:{" "}
              <Filled
                value={SITE_CREATOR.portfolioUrl}
                placeholder={PLACEHOLDERS.portfolioUrl}
                href={SITE_CREATOR.portfolioUrl ?? undefined}
              />
            </li>
          </ul>
        </Section>
      </main>
      <SiteFooter dataUpdatedAt={meta.generatedAt} />
    </div>
  );
}
