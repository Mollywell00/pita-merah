// Source, period, unit, and dates of a relation card (PERATURAN-PROYEK.md § 1 and § 10 rule 3).

import Link from "next/link";
import { formatDate } from "@/lib/format";

export type RelationSource = {
  title: string;
  bpsVar: number | null;
  releasedAt: string | null;
  fetchedAt: string;
};

type RelationMetaProps = {
  sources: readonly RelationSource[];
  period: string; // formatted, e.g. "Feb 2026"
  unit: string; // e.g. "rupiah per bulan"
  notes?: readonly string[];
};

function newest(dates: readonly (string | null)[]): string | null {
  return (
    dates
      .filter((date): date is string => date !== null)
      .sort()
      .at(-1) ?? null
  );
}

export function RelationMeta({ sources, period, unit, notes = [] }: RelationMetaProps) {
  return (
    <div className="flex flex-col gap-2 text-xs text-muted-foreground">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt>Sumber</dt>
        <dd>
          {sources.map((source, index) => (
            <span key={source.title}>
              {index > 0 && "; "}
              BPS, {source.title}
              {source.bpsVar !== null && ` (var ${source.bpsVar})`}
            </span>
          ))}
        </dd>
        <dt>Periode</dt>
        <dd>{period}</dd>
        <dt>Satuan</dt>
        <dd>{unit}</dd>
        <dt>Rilis BPS</dt>
        <dd>{formatDate(newest(sources.map((source) => source.releasedAt)))}</dd>
        <dt>Diambil</dt>
        <dd>{formatDate(newest(sources.map((source) => source.fetchedAt)))}</dd>
      </dl>
      {notes.length > 0 && (
        <ul className="list-disc pl-4">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <p>
        <Link href="/metodologi" className="underline underline-offset-4 hover:text-foreground">
          Cara data diolah
        </Link>
      </p>
    </div>
  );
}
