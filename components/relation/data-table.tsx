"use client";

// Table twin of a chart (PERATURAN-PROYEK.md § 8.1 rule 8). Cells arrive formatted; null = no data.
// A client component on purpose: server pages then send only the rows (data) in the RSC payload,
// not the full table markup. Hidden twins are not rendered at all (RelationView), so this keeps
// the theme and province pages light.

import { useEffect, useRef, useState } from "react";
import { EMPTY_VALUE, EMPTY_VALUE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TableColumn = { key: string; label: string; numeric?: boolean };
export type TableRow = { key: string; cells: Record<string, string | null> };

type DataTableProps = {
  caption: string;
  columns: readonly TableColumn[];
  rows: readonly TableRow[];
  /**
   * Name of the scroll region. Given = the box is always a focusable region (also in the static
   * HTML), for tables that are known to be wide (the release calendar).
   */
  scrollLabel?: string;
};

/**
 * True while the content is wider than the box. Watched with a ResizeObserver, so a rotated phone
 * or a resized window updates it.
 */
function useOverflowX<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const check = () => setOverflows(box.scrollWidth > box.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return { ref, overflows };
}

export function DataTable({ caption, columns, rows, scrollLabel }: DataTableProps) {
  const { ref, overflows } = useOverflowX<HTMLDivElement>();
  // A box that scrolls sideways must be reachable with the keyboard (WCAG 2.1.1): it then becomes
  // a named, focusable region. A table that fits gets no extra Tab stop.
  const scrollProps =
    scrollLabel !== undefined || overflows
      ? { role: "region", "aria-label": scrollLabel ?? caption, tabIndex: 0 as const }
      : {};
  return (
    <div
      ref={ref}
      {...scrollProps}
      className="relative overflow-x-auto focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b">
            {columns.map((column, index) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  "px-2 py-2 text-xs font-medium text-muted-foreground first:pl-0 last:pr-0",
                  column.numeric ? "text-right" : "text-left",
                  index === 0 && "w-1/2",
                )}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b last:border-b-0">
              {columns.map((column, index) => {
                const value = row.cells[column.key] ?? null;
                const Cell = index === 0 ? "th" : "td";
                return (
                  <Cell
                    key={column.key}
                    scope={index === 0 ? "row" : undefined}
                    className={cn(
                      "px-2 py-2 font-normal first:pl-0 last:pr-0",
                      column.numeric ? "text-right" : "text-left",
                    )}
                  >
                    {value === null ? (
                      <span title={EMPTY_VALUE_LABEL}>
                        <span aria-hidden>{EMPTY_VALUE}</span>
                        <span className="sr-only">{EMPTY_VALUE_LABEL}</span>
                      </span>
                    ) : (
                      value
                    )}
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
