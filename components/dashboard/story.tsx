// Dashboard story "Dari Sekolah sampai Dapur" (Tahap 4b). Five steps of headline numbers for the
// chosen region and period. Every number shows its region, period, unit, and source.

import { Globe } from "lucide-react";
import Link from "next/link";
import { NATIONAL_CODE } from "@/etl/config/regions";
import { findRelation } from "@/etl/relations/registry";
import { type StoryFact, type StoryStep, buildStory, stepRelations } from "@/lib/dashboard-story";
import { getRelation } from "@/lib/data";
import {
  FILTER_PARAMS,
  type SearchParams,
  compareHref,
  paramReader,
  provincePath,
  readFilters,
  themeHref,
} from "@/lib/filters";
import { EMPTY_VALUE, EMPTY_VALUE_LABEL, formatMeasure, formatPeriod } from "@/lib/format";
import { relationLabels } from "@/lib/indicator-catalog";
import { THEMES } from "@/lib/themes";
import { regionName, yearRangeMessage } from "../relation/cards/province-scatter";

type StoryProps = { region: string; year: string | null };

/** "BPS, <indicator> (var N); ..." for the indicators behind some facts, without repeats. */
export function sourceText(facts: readonly StoryFact[]): string {
  const sources = [...new Set(facts.map((fact) => fact.relation))].flatMap((id) =>
    getRelation(id).indicators.filter((indicator) =>
      facts.some((fact) => fact.indicators.includes(indicator.id)),
    ),
  );
  return [...new Map(sources.map((source) => [source.id, source])).values()]
    .map(
      (source) =>
        `BPS, ${source.title}${source.source.bpsVar === null ? "" : ` (var ${source.source.bpsVar})`}`,
    )
    .join("; ");
}

export function DashboardStory({ region, year }: StoryProps) {
  const steps = buildStory(getRelation, region, year);
  return (
    <ol className="flex flex-col gap-6" aria-label="Lima langkah, dari sekolah sampai dapur">
      {steps.map((step, index) => (
        <StepCard key={step.id} step={step} number={index + 1} region={region} year={year} />
      ))}
    </ol>
  );
}

function StepCard({ step, number, region, year }: StoryProps & { step: StoryStep; number: number }) {
  const relations = stepRelations(step);

  return (
    <li
      id={step.id}
      className="flex scroll-mt-24 flex-col gap-4 spotlight-card rounded-lg border bg-card p-4 sm:p-6"
      data-story-step={step.id}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold tabular"
          aria-hidden
        >
          {number}
        </span>
        <div className="flex flex-col gap-1">
          <h2 id={`${step.id}-judul`} className="text-2xl font-semibold tracking-tight">
            <span className="sr-only">Langkah {number}: </span>
            {step.title}
          </h2>
          <p className="text-sm text-muted-foreground">{step.question}</p>
        </div>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {step.facts.map((fact) => (
          <FactTile key={fact.id} fact={fact} region={region} year={year} />
        ))}
      </ul>
      <footer className="flex flex-col gap-2 border-t pt-3 text-xs text-muted-foreground">
        <p>Sumber: {sourceText(step.facts)}</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {relations.map((id) => {
            const relation = findRelation(id);
            return (
              <li key={id}>
                <Link
                  href={themeHref(relation.theme, region, year, id)}
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  Lihat grafik R{Number(id.slice(1))}
                  <span className="sr-only">: {relation.question}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </footer>
    </li>
  );
}

export function FactTile({ fact, region, year }: StoryProps & { fact: StoryFact }) {
  const format = (value: number) => formatMeasure(value, fact.unit, { decimals: fact.decimals });
  const place = fact.scope === "national" ? "Indonesia" : regionName(region);
  const nationalOnly = fact.scope === "national" && region !== NATIONAL_CODE;

  return (
    <li className="flex flex-col gap-1 rounded-md border bg-background p-3" data-story-fact={fact.id}>
      <p className="text-sm font-medium">
        {fact.label}
        {fact.group && <span className="font-normal text-muted-foreground">: {fact.group}</span>}
      </p>
      {fact.value === null ? (
        <p className="text-2xl font-semibold tracking-tight" title={EMPTY_VALUE_LABEL}>
          <span aria-hidden>{EMPTY_VALUE}</span>
          <span className="sr-only">{EMPTY_VALUE_LABEL}</span>
        </p>
      ) : (
        <p className="text-2xl font-semibold tracking-tight">{format(fact.value)}</p>
      )}
      <p className="text-xs text-muted-foreground">
        {fact.period === null
          ? yearRangeMessage(year, fact.periods)
          : `${place} · ${formatPeriod(fact.period)} · ${fact.unitLabel}`}
      </p>
      {fact.period !== null && fact.value === null && (
        <p className="text-xs text-muted-foreground">Data {place} tidak tersedia untuk periode ini.</p>
      )}
      {fact.national !== null && (
        <p className="text-xs text-muted-foreground">Indonesia: {format(fact.national)}</p>
      )}
      {nationalOnly && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Globe className="size-3" aria-hidden />
          Data nasional, BPS tidak menerbitkan angka per provinsi.
        </p>
      )}
    </li>
  );
}

/** Theme cards and the province shortcuts, below the story. */
function Explore({ region, year }: StoryProps) {
  const isNational = region === NATIONAL_CODE;
  const yearQuery = year ? `?${FILTER_PARAMS.year}=${year}` : "";
  const name = regionName(region);
  const shortcuts = isNational
    ? [
        { href: `/provinsi${yearQuery}`, label: "Profil provinsi", text: "Angka utama setiap provinsi." },
        { href: `/bandingkan${yearQuery}`, label: "Bandingkan provinsi", text: "Dua provinsi berdampingan." },
      ]
    : [
        {
          href: `${provincePath(region)}${yearQuery}`,
          label: `Profil ${name}`,
          text: `Angka utama ${name}.`,
        },
        {
          href: compareHref(year ? `${FILTER_PARAMS.year}=${year}` : "", { a: region, b: null }),
          label: `Bandingkan ${name}`,
          text: `${name} dan satu provinsi lain berdampingan.`,
        },
      ];

  return (
    <>
      <section aria-labelledby="jelajahi-tema" className="flex flex-col gap-4">
        <h2 id="jelajahi-tema" className="text-2xl font-semibold tracking-tight">
          Jelajahi tema
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {THEMES.map((theme) => (
            <li
              key={theme.slug}
              className="relative flex flex-col gap-2 spotlight-card rounded-lg border bg-card p-4 sm:p-5"
            >
              <h3 className="font-semibold">
                <Link
                  href={themeHref(theme.slug, region, year)}
                  className="underline-offset-4 after:absolute after:inset-0 after:rounded-lg hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  {theme.title}
                </Link>
              </h3>
              <p className="text-sm text-muted-foreground">{theme.description}</p>
              <p className="text-xs text-muted-foreground">
                {theme.relations.length} relasi: {relationLabels(theme.relations)}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="lihat-provinsi" className="flex flex-col gap-4">
        <h2 id="lihat-provinsi" className="text-2xl font-semibold tracking-tight">
          Lihat per provinsi
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {shortcuts.map((shortcut) => (
            <li
              key={shortcut.label}
              className="relative flex flex-col gap-1 spotlight-card rounded-lg border bg-card p-4 sm:p-5"
            >
              <Link
                href={shortcut.href}
                className="font-semibold underline-offset-4 after:absolute after:inset-0 after:rounded-lg hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {shortcut.label}
              </Link>
              <p className="text-sm text-muted-foreground">{shortcut.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Everything on the dashboard that depends on the filters. */
export function DashboardBody({ region, year }: StoryProps) {
  return (
    <div className="flex flex-col gap-10">
      <p className="text-sm text-muted-foreground" data-dashboard-region>
        Wilayah: <span className="font-medium text-foreground">{regionName(region)}</span> · Periode:{" "}
        <span className="font-medium text-foreground">{year ?? "terbaru"}</span>
      </p>
      <DashboardStory region={region} year={year} />
      <Explore region={region} year={year} />
    </div>
  );
}

/** DashboardBody with the filters from the page's searchParams. Render it inside <Suspense>. */
export async function FilteredDashboardBody({
  searchParams,
  years,
}: {
  searchParams: Promise<SearchParams>;
  years: readonly string[];
}) {
  const filters = readFilters(paramReader(await searchParams), years);
  return <DashboardBody region={filters.region} year={filters.year} />;
}
