import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardBody, FilteredDashboardBody } from "@/components/dashboard/story";
import { getMeta } from "@/lib/data";
import { filterYears } from "@/lib/data-schema";
import { DEFAULT_FILTERS, type SearchParams } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Dari sekolah sampai dapur: angka utama data BPS tentang pendidikan, kerja, upah, harga, dan pengeluaran makanan.",
};

// Dashboard: the story "Dari Sekolah sampai Dapur", then the themes and the province pages.
// The static shell shows the default filters; ?provinsi and ?periode are read inside <Suspense>.
export default function DashboardPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const years = filterYears(getMeta());
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">Dashboard</p>
        <h1 className="text-heading font-semibold tracking-tight">Dari sekolah sampai dapur</h1>
        <p className="max-w-prose text-muted-foreground">
          Lima langkah data BPS: pendidikan, kerja, upah, harga, dan pengeluaran untuk makan. Setiap angka
          berdiri sendiri. Urutan ini adalah cara membaca, bukan rantai sebab-akibat. Pilih provinsi dan
          periode di bagian atas halaman.
        </p>
      </div>
      <Suspense fallback={<DashboardBody region={DEFAULT_FILTERS.region} year={DEFAULT_FILTERS.year} />}>
        <FilteredDashboardBody searchParams={searchParams} years={years} />
      </Suspense>
    </div>
  );
}
