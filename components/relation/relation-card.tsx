// Relation card: question -> answer -> chart -> table twin -> meta -> actions (ALUR-KERJA.md § 5, Tahap 1).

import { Globe } from "lucide-react";
import type { ReactNode } from "react";
import type { RelationId } from "@/etl/lib/types";
import { findRelation } from "@/etl/relations/registry";
import type { CsvData } from "@/lib/csv";
import { exportFileName } from "@/lib/export-filename";
import { cn } from "@/lib/utils";
import { RelationActions } from "./relation-actions";
import { RelationMeta, type RelationSource } from "./relation-meta";
import { RelationView } from "./relation-view";

type RelationCardProps = {
  id: RelationId;
  /** Card title, always a question (PERATURAN-PROYEK.md § 10 rule 1). */
  question: string;
  /** Answer sentence, generated from the data, never written by hand (§ 10 rule 2). */
  answer: string;
  /** National-only data ignores the province filter (RISET-API.md § 4 E). */
  national?: boolean;
  chart: ReactNode;
  table: ReactNode;
  sources: readonly RelationSource[];
  period: string;
  unit: string;
  notes?: readonly string[];
  csv: CsvData;
  className?: string;
};

export function RelationCard({
  id,
  question,
  answer,
  national = false,
  chart,
  table,
  sources,
  period,
  unit,
  notes,
  csv,
  className,
}: RelationCardProps) {
  const headingId = `${id}-question`;

  return (
    <article
      id={id}
      aria-labelledby={headingId}
      className={cn(
        "flex scroll-mt-24 flex-col gap-5 spotlight-card rounded-lg border bg-card p-4 sm:p-6",
        className,
      )}
    >
      <header className="flex flex-col gap-2">
        {national && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Globe className="size-3.5" aria-hidden />
            Data nasional
          </p>
        )}
        <h2 id={headingId} className="text-card-title font-semibold tracking-tight">
          {question}
        </h2>
        <p className="font-medium">{answer}</p>
      </header>
      <RelationView chart={chart} table={table} />
      <footer className="flex flex-col gap-4 border-t pt-4">
        <RelationMeta sources={sources} period={period} unit={unit} notes={notes} />
        <RelationActions
          cardId={id}
          fileName={exportFileName(id, findRelation(id).title, csv)}
          title={question}
          sourceLine={`Sumber: BPS · ${period} · Benang Merah (bukan layanan resmi BPS)`}
          csv={csv}
        />
      </footer>
    </article>
  );
}
