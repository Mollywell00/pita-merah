import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable } from "@/components/relation/data-table";
import { getIndicatorCatalog, getMeta } from "@/lib/data";
import { formatDate, formatPeriod } from "@/lib/format";
import { relationLabels } from "@/lib/indicator-catalog";

export const metadata: Metadata = {
  title: "Kalender rilis",
  description:
    "Kapan BPS terakhir memperbarui setiap data yang dipakai Benang Merah, dan seberapa sering data itu terbit.",
};

const BPS_RELEASE_CALENDAR = "https://www.bps.go.id/id/arc";

// Release overview from the processed metadata. It shows facts only (last BPS update, cadence);
// it does not guess the next release date. The official schedule is the BPS release calendar.
export default function CalendarPage() {
  const catalog = getIndicatorCatalog();
  const meta = getMeta();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-heading font-semibold tracking-tight">Kalender rilis</h1>
        <p className="max-w-prose text-muted-foreground">
          Daftar ini menunjukkan kapan BPS terakhir memperbarui setiap data yang dipakai Benang Merah, dan
          seberapa sering data itu terbit. Data paling baru diperbarui ada di urutan teratas.
        </p>
        <p className="max-w-prose text-sm text-muted-foreground">
          Untuk tanggal rilis berikutnya, buka{" "}
          <a
            href={BPS_RELEASE_CALENDAR}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-foreground underline underline-offset-4 hover:text-muted-foreground"
          >
            Rencana Terbit BPS
            <ExternalLink className="size-3.5" aria-hidden />
            <span className="sr-only">(membuka tab baru)</span>
          </a>
          . Benang Merah tidak menebak tanggal rilis.
        </p>
      </div>

      <section aria-labelledby="daftar-rilis" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="daftar-rilis" className="text-2xl font-semibold tracking-tight">
            {catalog.length} data BPS
          </h2>
          <p className="text-sm text-muted-foreground">
            Data terakhir diolah: {formatDate(meta.generatedAt)}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4 sm:p-6">
          <DataTable
            caption="Data BPS yang dipakai Benang Merah, diurutkan dari pembaruan BPS terbaru"
            scrollLabel="Tabel kalender rilis"
            columns={[
              { key: "title", label: "Data" },
              { key: "cadence", label: "Terbit" },
              { key: "latest", label: "Periode terbaru" },
              { key: "released", label: "Diperbarui BPS" },
              { key: "relations", label: "Dipakai di" },
            ]}
            rows={catalog.map((row) => ({
              key: row.id,
              cells: {
                title: row.bpsVar === null ? row.title : `${row.title} (var ${row.bpsVar})`,
                cadence: row.cadence,
                latest: row.latestPeriod === null ? null : formatPeriod(row.latestPeriod),
                released: row.releasedAt === null ? null : formatDate(row.releasedAt),
                relations: row.relations.length === 0 ? null : relationLabels(row.relations),
              },
            }))}
          />
        </div>
        <p className="max-w-prose text-xs text-muted-foreground">
          &ldquo;Diperbarui BPS&rdquo; adalah tanggal pembaruan terakhir variabel di API BPS. Tanggal ini bisa
          berubah saat BPS merevisi angka lama. Cara setiap data diolah ada di{" "}
          <Link href="/metodologi" className="underline underline-offset-4 hover:text-foreground">
            Metodologi
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
