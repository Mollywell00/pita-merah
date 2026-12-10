import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteLogo } from "@/components/shell/site-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { getMeta } from "@/lib/data";

// Temporary landing page (Tahap 1). The full content is built in Tahap 4 (docs/ALUR-KERJA.md § 5).
export default function HomePage() {
  const meta = getMeta();

  return (
    <>
      <header className="mx-auto flex w-full max-w-page items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <SiteLogo />
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-page flex-1 flex-col justify-center gap-6 px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-display font-semibold tracking-tight">Benang Merah</h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Temukan hubungan antar data statistik Indonesia: pendidikan, pekerjaan, harga, dan ekonomi daerah.
          13 relasi dalam 4 tema, untuk 38 provinsi.
        </p>
        <div>
          <Button asChild size="lg">
            <Link href="/dashboard">
              Buka dashboard
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </main>
      <SiteFooter dataUpdatedAt={meta.generatedAt} />
    </>
  );
}
