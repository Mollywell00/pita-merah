import type { Metadata } from "next";
import { R12Card } from "@/components/relation/cards/r12-card";
import { DEFAULT_FILTERS } from "@/lib/filters";

export const metadata: Metadata = { title: "Design system" };

// Skeleton: shows a real relation card. Full documentation comes in Tahap 4.
// The card uses the default filters (latest period), so the page stays static.
export default function DesignSystemPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-heading font-semibold tracking-tight">Design system</h1>
        <p className="max-w-prose text-muted-foreground">
          Standar tampilan Benang Merah. Halaman ini masih kerangka dan akan dilengkapi.
        </p>
      </div>

      <section aria-labelledby="relation-card-heading" className="flex flex-col gap-4">
        <h2 id="relation-card-heading" className="text-card-title font-semibold">
          Kartu relasi
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          Urutan isi: pertanyaan, jawaban, grafik, tabel kembar, sumber, lalu aksi. Contoh di bawah memakai
          kartu R12 (upah menurut pendidikan).
        </p>
        <div className="grid grid-cols-12 gap-6">
          <R12Card filters={DEFAULT_FILTERS} className="col-span-12 xl:col-span-6" />
        </div>
      </section>
    </div>
  );
}
