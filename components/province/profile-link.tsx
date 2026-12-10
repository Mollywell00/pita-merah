// "Lihat profil {provinsi}" on the theme pages, when the province filter is set. Render it inside <Suspense>.

import { MapPin } from "lucide-react";
import Link from "next/link";
import { NATIONAL_CODE, findRegion } from "@/etl/config/regions";
import { FILTER_PARAMS, type SearchParams, paramReader, provincePath, readFilters } from "@/lib/filters";

export async function ProvinceProfileLink({
  searchParams,
  years,
}: {
  searchParams: Promise<SearchParams>;
  years: readonly string[];
}) {
  const { region, year } = readFilters(paramReader(await searchParams), years);
  if (region === NATIONAL_CODE) return null;
  const query = year ? `?${FILTER_PARAMS.year}=${year}` : "";
  return (
    <p>
      <Link
        href={`${provincePath(region)}${query}`}
        className="inline-flex items-center gap-1.5 text-sm underline underline-offset-4 hover:text-muted-foreground"
      >
        <MapPin className="size-4" aria-hidden />
        Lihat profil {findRegion(region)?.name}
      </Link>
    </p>
  );
}
