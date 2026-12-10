import Link from "next/link";
import { formatDate } from "@/lib/format";

/** Footer on every page. The disclaimer is required (PERATURAN-PROYEK.md § 1). */
export function SiteFooter({ dataUpdatedAt }: { dataUpdatedAt: string | null }) {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-page flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>Bukan layanan resmi BPS. Data bersumber dari Badan Pusat Statistik.</p>
        <p>
          Data diolah: {formatDate(dataUpdatedAt)} ·{" "}
          <Link href="/metodologi" className="underline underline-offset-4 hover:text-foreground">
            Metodologi
          </Link>
        </p>
      </div>
    </footer>
  );
}
