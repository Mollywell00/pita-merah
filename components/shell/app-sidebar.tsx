import { Suspense } from "react";
import { SiteLogo } from "./site-logo";
import { SiteNav, SiteNavWithFilters } from "./site-nav";

/** Desktop sidebar (lg and up). On smaller screens MobileNav shows the same links. */
export function AppSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-8 overflow-y-auto border-r bg-card px-3 py-5 lg:flex">
      <div className="px-3">
        <SiteLogo />
      </div>
      <Suspense fallback={<SiteNav />}>
        <SiteNavWithFilters />
      </Suspense>
    </aside>
  );
}
