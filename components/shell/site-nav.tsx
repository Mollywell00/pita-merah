"use client";

import {
  BookOpenText,
  Briefcase,
  CalendarDays,
  GitCompareArrows,
  HeartHandshake,
  Landmark,
  LayoutDashboard,
  MapPin,
  type LucideIcon,
  Palette,
  ShoppingBasket,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { navQuery } from "@/lib/filters";
import { NAV_SECTIONS, type NavIcon, isActivePath } from "@/lib/navigation";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  labor: Briefcase,
  welfare: HeartHandshake,
  "purchasing-power": ShoppingBasket,
  "regional-economy": Landmark,
  province: MapPin,
  compare: GitCompareArrows,
  methodology: BookOpenText,
  calendar: CalendarDays,
  "design-system": Palette,
};

type SiteNavProps = {
  /** Current path, for the active link. null in the static fallback (no URL yet). */
  pathname?: string | null;
  /** Query string appended to every link, e.g. "?provinsi=3200". */
  query?: string;
  onNavigate?: () => void;
};

/** Plain links without URL hooks. Use it as the <Suspense> fallback of SiteNavWithFilters. */
export function SiteNav({ pathname = null, query = "", onNavigate }: SiteNavProps) {
  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-6">
      {NAV_SECTIONS.map((section) => (
        <div key={section.label} className="flex flex-col gap-1">
          <p className="px-3 text-xs font-medium text-muted-foreground">{section.label}</p>
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = pathname !== null && isActivePath(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={`${item.href}${query}`}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors hover:bg-accent",
                      active ? "bg-accent font-medium" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** SiteNav with the active link and links that keep the global filters. Wrap it in <Suspense>. */
export function SiteNavWithFilters({ onNavigate }: Pick<SiteNavProps, "onNavigate">) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <SiteNav
      pathname={pathname}
      query={navQuery(pathname, searchParams.toString())}
      onNavigate={onNavigate}
    />
  );
}
