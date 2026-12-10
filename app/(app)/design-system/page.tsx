import type { Metadata } from "next";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { DataTable } from "@/components/relation/data-table";
import { RelationCard } from "@/components/relation/relation-card";
import { getIndicator } from "@/lib/data";
import { buildWageDemo } from "./wage-demo";

export const metadata: Metadata = { title: "Design system" };

// Skeleton for Tahap 1: shows the relation card with real data. Full documentation comes in Tahap 4.
export default function DesignSystemPage() {
  const indicator = getIndicator("avg_wage_by_education");
  const demo = buildWageDemo(indicator);
  const question = "Berapa rata-rata upah buruh menurut jenjang pendidikan?";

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
          data upah menurut pendidikan.
        </p>
        <div className="grid grid-cols-12 gap-6">
          <RelationCard
            id="contoh-kartu-relasi"
            className="col-span-12 xl:col-span-6"
            question={question}
            answer={demo.answer}
            national
            chart={
              <HorizontalBarChart
                data={demo.bars}
                title={question}
                description={`Grafik batang rata-rata upah bersih sebulan buruh per jenjang pendidikan, ${demo.periodLabel}, dalam rupiah.`}
                unit="rupiah"
              />
            }
            table={
              <DataTable
                caption={`Rata-rata upah buruh menurut pendidikan, ${demo.periodLabel}`}
                columns={[
                  { key: "education", label: "Pendidikan" },
                  { key: "wage", label: "Upah per bulan", numeric: true },
                ]}
                rows={demo.tableRows}
              />
            }
            sources={[
              {
                title: indicator.title,
                bpsVar: indicator.source.bpsVar,
                releasedAt: indicator.releasedAt,
                fetchedAt: indicator.fetchedAt,
              },
            ]}
            period={demo.periodLabel}
            unit="rupiah per bulan"
            notes={["Data tersedia untuk 2016 dan 2024–2026. Tahun 2016 tidak ditampilkan."]}
            csv={demo.csv}
          />
        </div>
      </section>
    </div>
  );
}
