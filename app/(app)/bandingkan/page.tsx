import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComparePickers } from "@/components/province/compare-pickers";
import { ProvinceSections } from "@/components/province/province-sections";
import { findRegion } from "@/etl/config/regions";
import { getMeta } from "@/lib/data";
import { filterYears } from "@/lib/data-schema";
import {
  type ComparePair,
  type SearchParams,
  compareHref,
  paramReader,
  readComparePair,
  readFilters,
} from "@/lib/filters";

export const metadata: Metadata = {
  title: "Bandingkan provinsi",
  description: "Bandingkan angka utama data BPS dua provinsi secara berdampingan.",
};

// Pairs offered when no pair is chosen yet: neighbors and far ends of the rankings.
const EXAMPLE_PAIRS: readonly [string, string][] = [
  ["3200", "3500"],
  ["3100", "9700"],
  ["5100", "5200"],
];

type ComparePageProps = { searchParams: Promise<SearchParams> };

export default function ComparePage({ searchParams }: ComparePageProps) {
  const years = filterYears(getMeta());
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-heading font-semibold tracking-tight">Bandingkan provinsi</h1>
        <p className="max-w-prose text-muted-foreground">
          Pilih dua provinsi untuk melihat angka utamanya berdampingan, posisinya di antara 38 provinsi, dan
          angka nasional. Peringkat 1 berarti nilai tertinggi.
        </p>
      </div>
      {/* The static fallback (example pairs) is much shorter than a comparison. At least one screen
          of height keeps the footer below the fold, so the swap does not shift it (CLS). */}
      <div className="min-h-dvh">
        <Suspense fallback={<CompareView pair={{ a: null, b: null }} year={null} current="" disabled />}>
          <FilteredCompare searchParams={searchParams} years={years} />
        </Suspense>
      </div>
    </div>
  );
}

async function FilteredCompare({ searchParams, years }: ComparePageProps & { years: readonly string[] }) {
  const params = await searchParams;
  const reader = paramReader(params);
  const current = new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) => (typeof value === "string" ? [[key, value]] : [])),
  ).toString();
  return (
    <CompareView pair={readComparePair(reader)} year={readFilters(reader, years).year} current={current} />
  );
}

type CompareViewProps = { pair: ComparePair; year: string | null; current: string; disabled?: boolean };

function CompareView({ pair, year, current, disabled = false }: CompareViewProps) {
  const { a, b } = pair;
  return (
    <div className="flex flex-col gap-8">
      <ComparePickers a={a} b={b} current={current} disabled={disabled} />
      {a === null || b === null ? (
        <div className="flex flex-col gap-2 rounded-lg border border-dashed p-4 text-sm sm:p-6">
          <p>Pilih provinsi A dan provinsi B. Atau mulai dari contoh ini:</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {EXAMPLE_PAIRS.map(([first, second]) => (
              <li key={`${first}-${second}`}>
                <Link
                  href={compareHref(current, { a: first, b: second })}
                  className="underline underline-offset-4 hover:text-muted-foreground"
                >
                  {findRegion(first)?.name} dan {findRegion(second)?.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : a === b ? (
        <p className="rounded-lg border border-dashed p-4 text-sm sm:p-6">
          Provinsi A dan B sama. Pilih provinsi lain untuk salah satunya.
        </p>
      ) : (
        <ProvinceSections codes={[a, b]} year={year} />
      )}
    </div>
  );
}
