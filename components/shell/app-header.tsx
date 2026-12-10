import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { GlobalFiltersControl, GlobalFiltersFallback } from "./global-filters";
import { MobileNav } from "./mobile-nav";
import { SiteLogo } from "./site-logo";

/** Top bar: menu (mobile), logo (mobile), global filters, theme toggle. */
export function AppHeader({ years }: { years: readonly string[] }) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
      <div className="mx-auto flex max-w-page flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 lg:hidden">
          <MobileNav />
          <SiteLogo />
        </div>
        <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1">
          <Suspense fallback={<GlobalFiltersFallback years={years} />}>
            <GlobalFiltersControl years={years} />
          </Suspense>
        </div>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
