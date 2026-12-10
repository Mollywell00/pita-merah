import { AppHeader } from "@/components/shell/app-header";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { SiteFooter } from "@/components/shell/site-footer";
import { filterYears } from "@/lib/data-schema";
import { getMeta } from "@/lib/data";

/** Dashboard shell: sidebar, header with global filters, content, footer. */
export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const meta = getMeta();

  return (
    <div className="flex min-h-dvh flex-1">
      <a
        href="#konten"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Langsung ke konten
      </a>
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader years={filterYears(meta)} />
        <main id="konten" className="mx-auto w-full max-w-page flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
        <SiteFooter dataUpdatedAt={meta.generatedAt} />
      </div>
    </div>
  );
}
