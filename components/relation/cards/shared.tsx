// Shared pieces for relation cards.

import { Clock, Globe } from "lucide-react";
import type { RelationId } from "@/etl/lib/types";
import { findRelation } from "@/etl/relations/registry";
import type { RelationData } from "@/lib/data-schema";
import { cn } from "@/lib/utils";
import type { RelationSource } from "../relation-meta";

export function sourcesOf(relation: RelationData, ids?: readonly string[]): RelationSource[] {
  return relation.indicators
    .filter((indicator) => !ids || ids.includes(indicator.id))
    .map((indicator) => ({
      title: indicator.title,
      bpsVar: indicator.source.bpsVar,
      releasedAt: indicator.releasedAt,
      fetchedAt: indicator.fetchedAt,
    }));
}

type NoticeCardProps = {
  id: RelationId;
  national?: boolean;
  message: string;
  icon?: "clock";
  className?: string;
};

/** Card frame with the question and a short message: no data for the period, or not built yet. */
export function RelationNoticeCard({ id, national = false, message, icon, className }: NoticeCardProps) {
  const relation = findRelation(id);
  return (
    <article
      id={id}
      aria-labelledby={`${id}-question`}
      className={cn(
        "col-span-12 flex scroll-mt-24 flex-col gap-3 spotlight-card rounded-lg border bg-card p-4 sm:p-6",
        className,
      )}
    >
      {national && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Globe className="size-3.5" aria-hidden />
          Data nasional
        </p>
      )}
      <h2 id={`${id}-question`} className="text-card-title font-semibold tracking-tight">
        {relation.question}
      </h2>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        {icon === "clock" && <Clock className="size-4" aria-hidden />}
        {message}
      </p>
    </article>
  );
}
