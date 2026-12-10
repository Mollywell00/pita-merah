// Table twin of a chart (PERATURAN-PROYEK.md § 8.1 rule 8). Cells arrive formatted; null = no data.

import { EMPTY_VALUE, EMPTY_VALUE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TableColumn = { key: string; label: string; numeric?: boolean };
export type TableRow = { key: string; cells: Record<string, string | null> };

type DataTableProps = {
  caption: string;
  columns: readonly TableColumn[];
  rows: readonly TableRow[];
  /**
   * For a wide table that scrolls sideways on small screens: the scroll box becomes a named,
   * focusable region, so keyboard users can scroll it (WCAG 2.1.1).
   */
  scrollLabel?: string;
};

export function DataTable({ caption, columns, rows, scrollLabel }: DataTableProps) {
  const scrollProps =
    scrollLabel === undefined ? {} : { role: "region", "aria-label": scrollLabel, tabIndex: 0 as const };
  return (
    <div
      {...scrollProps}
      className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
