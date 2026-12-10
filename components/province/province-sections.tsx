// Theme sections of the province pages (Tahap 3). Each relation becomes a summary card with its
// headline numbers (lib/province-profile.ts) for one province (/provinsi/[kode]) or two (/bandingkan).
// Every number shows its period, unit, and source; every strip chart has a table twin.

import { Globe } from "lucide-react";
import Link from "next/link";
import { ProvinceStrip, type StripHighlight } from "@/components/charts/province-strip";
import { DataTable } from "@/components/relation/data-table";
import { RelationView } from "@/components/relation/relation-view";
import { NATIONAL_CODE, PROVINCES } from "@/etl/config/regions";
import type { RelationId } from "@/etl/lib/types";
import { findRelation } from "@/etl/relations/registry";
import { getRelation } from "@/lib/data";
import { FILTER_PARAMS, type SearchParams, paramReader, readFilters } from "@/lib/filters";
import { EMPTY_VALUE_LABEL, formatMeasure, formatPeriod } from "@/lib/format";
import {
  type HeadlineMeasure,
  NATIONAL_ONLY_RELATIONS,
  compareSentence,
  headlinesOf,
  measureHeadline,
  readProvince,
} from "@/lib/province-profile";
import { THEMES } from "@/lib/themes";
import { regionName, yearRangeMessage } from "../relation/cards/province-scatter";
import { sourcesOf } from "../relation/cards/shared";

/** One province: the emphasis color. Two provinces: the first two categorical colors (A, B). */
function highlightColors(count: number): StripHighlight["color"][] {
  return count === 1 ? ["var(--viz-accent)"] : ["var(--viz-1)", "var(--viz-2)"];
}

/** Link to the full card on the theme page, with the province (and year) as filters. */
function themeHref(slug: string, region: string | null, year: string | null, hash?: string): string {
  const params = new URLSearchParams();
  if (region && region !== NATIONAL_CODE) params.set(FILTER_PARAMS.region, region);
  if (year) params.set(FILTER_PARAMS.year, year);
  const query = params.toString();
  return `/tema/${slug}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}

type SectionsProps = {
  /** One province code (profile) or two (compare). */
  codes: readonly string[];
  year: string | null;
};

export function ProvinceSections({ codes, year }: SectionsProps) {
  return (
    <div className="flex flex-col gap-10">
      {THEMES.map((theme) => (
        <section key={theme.slug} aria-labelledby={`tema-${theme.slug}`} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id={`tema-${theme.slug}`} className="text-2xl font-semibold tracking-tight">
              {theme.title}
            </h2>
            <Link
              href={themeHref(theme.slug, codes[0], year)}
              className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Buka tema {theme.title.toLowerCase()}
            </Link>
          </div>
          <div className="grid grid-cols-12 gap-6">
            {theme.relations.map((id) =>
              NATIONAL_ONLY_RELATIONS.includes(id) ? (
                <NationalOnlyCard key={id} id={id} codes={codes} year={year} />
              ) : (
                <HeadlineCard key={id} id={id} codes={codes} year={year} />
              ),
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

const CARD_CLASS =
  "col-span-12 flex scroll-mt-24 flex-col gap-4 rounded-lg border bg-card p-4 sm:p-6 lg:col-span-6";

function NationalOnlyCard({
  id,
  codes,
  year,
}: {
  id: RelationId;
  codes: readonly string[];
  year: string | null;
}) {
  const relation = findRelation(id);
  const names = codes.map(regionName).join(" dan ");
  return (
    <article id={id} aria-labelledby={`${id}-question`} className={CARD_CLASS}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Globe className="size-3.5" aria-hidden />
        Data nasional
      </p>
      <h3 id={`${id}-question`} className="text-card-title font-semibold tracking-tight">
        {relation.question}
      </h3>
      <p className="text-sm text-muted-foreground">
        BPS menerbitkan data ini hanya untuk tingkat nasional, jadi tidak ada angka khusus {names}.
      </p>
      <Link
        href={themeHref(relation.theme, null, year, id)}
        className="text-sm underline underline-offset-4 hover:text-muted-foreground"
      >
        Lihat grafik nasional<span className="sr-only">: {relation.question}</span>
      </Link>
    </article>
  );
}

function HeadlineCard({
  id,
  codes,
  year,
}: {
  id: RelationId;
  codes: readonly string[];
  year: string | null;
}) {
  const relation = getRelation(id);
  const measures = headlinesOf(id).map((item) => measureHeadline(relation, item, year));
  const periods = [...new Set(measures.map((m) => m.period).filter((p): p is string => p !== null))];
  const units = [...new Set(measures.map((m) => m.unitLabel))];
  const sources = sourcesOf(relation);

  return (
    <article id={id} aria-labelledby={`${id}-question`} className={CARD_CLASS}>
      <h3 id={`${id}-question`} className="text-card-title font-semibold tracking-tight">
        {relation.question}
      </h3>
      <RelationView
        chart={
          <div className="flex flex-col gap-6">
            {measures.map((measure) => (
              <HeadlineBlock key={measure.headline.id} measure={measure} codes={codes} year={year} />
            ))}
          </div>
        }
        table={
          <div className="flex flex-col gap-6">
            {measures.map((measure) => (
              <HeadlineTable key={measure.headline.id} measure={measure} />
            ))}
          </div>
        }
      />
      <footer className="mt-auto flex flex-col gap-1 border-t pt-3 text-xs text-muted-foreground">
        <p>
          Sumber:{" "}
          {sources
            .map((source) => `BPS, ${source.title}${source.bpsVar === null ? "" : ` (var ${source.bpsVar})`}`)
            .join("; ")}
        </p>
        <p>
          Periode: {periods.length > 0 ? periods.map((period) => formatPeriod(period)).join("; ") : "—"} ·
          Satuan: {units.join("; ")}
        </p>
        <Link
          href={themeHref(relation.theme, codes[0], year, id)}
          className="w-fit underline underline-offset-4 hover:text-foreground"
        >
          Lihat grafik lengkap<span className="sr-only">: {relation.question}</span>
        </Link>
      </footer>
    </article>
  );
}

function HeadlineBlock({
  measure,
  codes,
  year,
}: {
  measure: HeadlineMeasure;
  codes: readonly string[];
  year: string | null;
}) {
  const { headline, period } = measure;
  const format = (value: number | null) =>
    value === null ? EMPTY_VALUE_LABEL : formatMeasure(value, headline.unit, { decimals: headline.decimals });

  if (period === null) {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{headline.label}</p>
        <p className="text-sm text-muted-foreground">{yearRangeMessage(year, measure.periods)}</p>
      </div>
    );
  }

  const colors = highlightColors(codes.length);
  const readings = codes.map((code, index) => ({
    code,
    name: regionName(code),
    color: colors[index],
    ...readProvince(measure, code),
  }));
  const nationalText = `Indonesia${headline.nationalIsSum ? " (jumlah)" : ""}: ${format(measure.national)}.`;
  const rankText = (rank: number | null, count: number) =>
    rank === null ? "tanpa peringkat" : `peringkat ${rank} dari ${count}`;

  return (
    <div className="flex flex-col gap-2" data-headline={headline.id}>
      <p className="text-sm font-medium">
        {headline.label}
        <span className="font-normal text-muted-foreground"> · {formatPeriod(period)}</span>
      </p>
      {readings.length === 1 ? (
        <div className="flex flex-col gap-0.5">
          <p className="text-2xl font-semibold tracking-tight tabular">{format(readings[0].value)}</p>
          <p className="text-sm text-muted-foreground">
            {readings[0].value === null
              ? `Data ${readings[0].name} tidak tersedia untuk periode ini.`
              : `${readings[0].name}, ${rankText(readings[0].rank, readings[0].count)}.`}{" "}
            {nationalText}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <ul className="flex flex-col gap-1">
            {readings.map((reading) => (
              <li key={reading.code} className="flex flex-wrap items-baseline gap-x-2">
                <span
                  className="size-2.5 shrink-0 self-center rounded-full"
                  style={{ background: reading.color }}
                  aria-hidden
                />
                <span className="text-sm">{reading.name}</span>
                <span className="font-semibold tabular">{format(reading.value)}</span>
                <span className="text-xs text-muted-foreground">{rankText(reading.rank, reading.count)}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {compareSentence(readings[0], readings[1], headline.decimals)} {nationalText}
          </p>
        </div>
      )}
      <ProvinceStrip
        data={measure.provinces.map((province) => ({
          key: province.code,
          label: province.name,
          value: province.value,
        }))}
        national={headline.nationalIsSum ? null : measure.national}
        highlights={readings.map((reading) => ({ key: reading.code, color: reading.color }))}
        unit={headline.unit}
        decimals={headline.decimals}
        title={`${headline.label}, ${formatPeriod(period)}, ${measure.provinces.length} provinsi`}
        description={`Setiap titik adalah satu provinsi, dari nilai terendah di kiri ke tertinggi di kanan. Disorot: ${readings
          .map((reading) => reading.name)
          .join(
            " dan ",
          )}. ${headline.nationalIsSum ? "" : "Garis tegak: Indonesia. "}Satuan: ${measure.unitLabel}.`}
      />
    </div>
  );
}

function HeadlineTable({ measure }: { measure: HeadlineMeasure }) {
  const { headline, period } = measure;
  if (period === null) return null;
  const ranked = [...measure.provinces].sort((a, b) => b.value - a.value);
  const rankByCode = new Map(ranked.map((province, index) => [province.code, index + 1]));
  const format = (value: number | null) =>
    value === null ? null : formatMeasure(value, headline.unit, { decimals: headline.decimals });
  const missing = PROVINCES.filter((province) => !rankByCode.has(province.code));

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">
        {headline.label} · {formatPeriod(period)}
      </p>
      <DataTable
        caption={`${headline.label}, ${formatPeriod(period)}, Indonesia dan 38 provinsi diurutkan dari tertinggi`}
        columns={[
          { key: "region", label: "Wilayah" },
          { key: "value", label: `Nilai (${measure.unitLabel})`, numeric: true },
          { key: "rank", label: "Peringkat", numeric: true },
        ]}
        rows={[
          {
            key: NATIONAL_CODE,
            cells: {
              region: headline.nationalIsSum ? "Indonesia (jumlah)" : "Indonesia",
              value: format(measure.national),
              rank: null,
            },
          },
          ...ranked.map((province) => ({
            key: province.code,
            cells: {
              region: province.name,
              value: format(province.value),
              rank: String(rankByCode.get(province.code)),
            },
          })),
          ...missing.map((province) => ({
            key: province.code,
            cells: { region: province.name, value: null, rank: null },
          })),
        ]}
      />
    </div>
  );
}

/** ProvinceSections with the period from the page's searchParams. Render it inside <Suspense>. */
export async function FilteredProvinceSections({
  codes,
  searchParams,
  years,
}: {
  codes: readonly string[];
  searchParams: Promise<SearchParams>;
  years: readonly string[];
}) {
  const { year } = readFilters(paramReader(await searchParams), years);
  return <ProvinceSections codes={codes} year={year} />;
}
