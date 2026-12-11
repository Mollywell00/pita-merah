"use client";

import { ChartColumn, Table2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type View = "chart" | "table";

/**
 * Chart | Table switch. The chart stays in the DOM (hidden in the table view), so PNG export always
 * finds it. The table is mounted only when it is chosen: hidden tables of 38 rows made the theme
 * and province pages heavy (DOM size, hydration) for content no one sees until they ask for it.
 */
export function RelationView({ chart, table }: { chart: ReactNode; table: ReactNode }) {
  const [view, setView] = useState<View>("chart");

  return (
    <div className="flex flex-col gap-4">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={view}
        onValueChange={(next) => {
          if (next === "chart" || next === "table") setView(next); // ignore "" (deselect)
        }}
        aria-label="Tampilan data"
      >
        <ToggleGroupItem value="chart" aria-label="Grafik">
          <ChartColumn aria-hidden />
          Grafik
        </ToggleGroupItem>
        <ToggleGroupItem value="table" aria-label="Tabel">
          <Table2 aria-hidden />
          Tabel
        </ToggleGroupItem>
      </ToggleGroup>
      <div hidden={view !== "chart"}>{chart}</div>
      {view === "table" && <div className="reveal-mount">{table}</div>}
    </div>
  );
}
