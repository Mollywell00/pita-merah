// Relation id -> card component. Relations without a card yet show a "Segera hadir" notice.

import type { ComponentType } from "react";
import type { RelationId } from "@/etl/lib/types";
import { findRelation } from "@/etl/relations/registry";
import { type GlobalFilters, readFilters } from "@/lib/filters";
import { R01Card } from "./r01-card";
import { R02Card } from "./r02-card";
import { R03Card } from "./r03-card";
import { R04Card } from "./r04-card";
import { R05Card } from "./r05-card";
import { R06Card } from "./r06-card";
import { R07Card } from "./r07-card";
import { R08Card } from "./r08-card";
import { R09Card } from "./r09-card";
import { R10Card } from "./r10-card";
import { R11Card } from "./r11-card";
import { R12Card } from "./r12-card";
import { R13Card } from "./r13-card";
import { RelationNoticeCard } from "./shared";

type CardProps = { filters: GlobalFilters; className?: string };

const CARDS: Partial<Record<RelationId, ComponentType<CardProps>>> = {
  r01: R01Card,
  r02: R02Card,
  r03: R03Card,
  r04: R04Card,
  r05: R05Card,
  r06: R06Card,
  r07: R07Card,
  r08: R08Card,
  r09: R09Card,
  r10: R10Card,
  r11: R11Card,
  r12: R12Card,
  r13: R13Card,
};

/** Grid width of each card on large screens (12-column grid). */
const SPANS: Partial<Record<RelationId, string>> = {
  r01: "col-span-12 xl:col-span-6",
  r03: "col-span-12 xl:col-span-6",
  r06: "col-span-12 xl:col-span-6",
  r11: "col-span-12 xl:col-span-6",
  // R5 is a tall 39-row chart, so R4 and R7 also take the full width (visual order = DOM order).
  r04: "col-span-12",
  r05: "col-span-12",
  r07: "col-span-12",
  // R8 and R10 are 38-row rankings; R9 sits between them, so all three take the full width.
  r08: "col-span-12",
  r09: "col-span-12",
  r10: "col-span-12",
  r02: "col-span-12 xl:col-span-6",
  r12: "col-span-12 xl:col-span-6",
  r13: "col-span-12",
};

export function hasCard(id: RelationId): boolean {
  return id in CARDS;
}

export function RelationCardFor({ id, filters }: { id: RelationId; filters: GlobalFilters }) {
  const Card = CARDS[id];
  if (!Card) {
    const relation = findRelation(id);
    return (
      <RelationNoticeCard
        id={id}
        national={relation.scope === "national"}
        icon="clock"
        message="Segera hadir. Kartu ini sedang disiapkan."
      />
    );
  }
  return <Card filters={filters} className={SPANS[id] ?? "col-span-12"} />;
}

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads the filters from the page's searchParams. Render it inside <Suspense>. */
export async function FilteredRelationCard({
  id,
  searchParams,
  years,
}: {
  id: RelationId;
  searchParams: Promise<SearchParams>;
  years: readonly string[];
}) {
  const params = await searchParams;
  const filters = readFilters(
    { get: (name) => (typeof params[name] === "string" ? (params[name] as string) : null) },
    years,
  );
  return <RelationCardFor id={id} filters={filters} />;
}
