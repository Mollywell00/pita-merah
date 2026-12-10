"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useTransition } from "react";
import { NATIONAL, PROVINCES } from "@/etl/config/regions";
import {
  DEFAULT_FILTERS,
  type GlobalFilters,
  filterHref,
  provinceFromPath,
  readFilters,
  showsRegionFilter,
} from "@/lib/filters";
import { FilterCombobox, type FilterOption } from "./filter-combobox";

const LATEST = "latest";
const CONTENT_ID = "konten"; // <main> in app/(app)/layout.tsx

const REGION_OPTIONS: readonly FilterOption[] = [
  { value: NATIONAL.code, label: `${NATIONAL.name} (nasional)` },
  ...PROVINCES.map((province) => ({ value: province.code, label: province.name })),
];

function yearOptions(years: readonly string[]): FilterOption[] {
  return [{ value: LATEST, label: "Terbaru" }, ...years.map((year) => ({ value: year, label: year }))];
}

type GlobalFiltersViewProps = {
  filters: GlobalFilters;
  years: readonly string[];
  onChange?: (filters: GlobalFilters) => void;
  disabled?: boolean;
  /** False on pages with their own province pickers (/bandingkan). */
  showRegion?: boolean;
};

/** Province and period filters. Without onChange it renders the static fallback. */
export function GlobalFiltersView({
  filters,
  years,
  onChange,
  disabled = false,
  showRegion = true,
}: GlobalFiltersViewProps) {
  return (
    <div role="group" aria-label="Filter global" className="flex flex-wrap items-center gap-2">
      {showRegion && (
        <FilterCombobox
          label="Provinsi"
          value={filters.region}
          options={REGION_OPTIONS}
          onChange={(region) => onChange?.({ ...filters, region })}
          searchPlaceholder="Cari provinsi…"
          disabled={disabled}
          className="w-full sm:w-64"
        />
      )}
      <FilterCombobox
        label="Periode"
        value={filters.year ?? LATEST}
        options={yearOptions(years)}
        onChange={(year) => onChange?.({ ...filters, year: year === LATEST ? null : year })}
        searchPlaceholder="Cari tahun…"
        disabled={disabled}
        className="w-full sm:w-44"
      />
    </div>
  );
}

/** Reads and writes the filters in the URL. Wrap it in <Suspense> with GlobalFiltersView as fallback. */
export function GlobalFiltersControl({ years }: { years: readonly string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const pathCode = provinceFromPath(pathname);
  const read = readFilters(searchParams, years);
  // On /provinsi/[kode] the province comes from the path, not from ?provinsi.
  const filters = pathCode ? { ...read, region: pathCode } : read;

  // Dims the page content while the new data loads (PERATURAN-PROYEK.md rule 17).
  useEffect(() => {
    const content = document.getElementById(CONTENT_ID);
    if (!content) return;
    content.toggleAttribute("data-pending", pending);
    content.setAttribute("aria-busy", String(pending));
  }, [pending]);

  function change(next: GlobalFilters) {
    const href = filterHref(pathname, searchParams.toString(), next);
    // A new province page is a new page (push); a filter on the same page replaces the entry.
    const samePage = href.split("?")[0] === pathname;
    startTransition(() => (samePage ? router.replace(href, { scroll: false }) : router.push(href)));
  }

  return (
    <div aria-busy={pending}>
      <GlobalFiltersView
        filters={filters}
        years={years}
        onChange={change}
        showRegion={showsRegionFilter(pathname)}
      />
    </div>
  );
}

/** Static version for the <Suspense> fallback: shows the defaults, not clickable. */
export function GlobalFiltersFallback({ years }: { years: readonly string[] }) {
  return <GlobalFiltersView filters={DEFAULT_FILTERS} years={years} disabled />;
}
