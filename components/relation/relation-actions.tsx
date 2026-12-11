"use client";

import { Check, FileDown, ImageDown, Link as LinkIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CSV_BOM, type CsvData, toCsv } from "@/lib/csv";
import { downloadBlob, svgToPng } from "@/lib/export-png";

const COPIED_RESET_MS = 2000;

type RelationActionsProps = {
  /** id of the card element; also the URL hash of the copied link. */
  cardId: string;
  /** Download name without extension; it says what the file holds (lib/export-filename.ts). */
  fileName: string;
  title: string;
  /** Source line printed under the PNG. */
  sourceLine: string;
  csv: CsvData;
};

export function RelationActions({ cardId, fileName, title, sourceLine, csv }: RelationActionsProps) {
  const [status, setStatus] = useState<string>("");
  const [copied, setCopied] = useState(false);

  async function exportPng() {
    const svg = document.getElementById(cardId)?.querySelector<SVGSVGElement>("svg[data-chart-svg]");
    if (!svg) return setStatus("Grafik belum siap. Coba lagi.");
    const styles = getComputedStyle(document.documentElement);
    try {
      const blob = await svgToPng(svg, {
        title,
        footer: sourceLine,
        background: styles.getPropertyValue("--viz-surface").trim(),
        textColor: styles.getPropertyValue("--foreground").trim(),
      });
      downloadBlob(blob, `${fileName}.png`);
      setStatus("Gambar PNG diunduh.");
    } catch {
      setStatus("Gambar gagal dibuat.");
    }
  }

  function exportCsv() {
    downloadBlob(new Blob([CSV_BOM + toCsv(csv)], { type: "text/csv;charset=utf-8" }), `${fileName}.csv`);
    setStatus("Data CSV diunduh.");
  }

  async function copyLink() {
    const url = new URL(window.location.href);
    url.hash = cardId;
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setStatus("Tautan disalin.");
      setTimeout(() => setCopied(false), COPIED_RESET_MS);
    } catch {
      setStatus("Tautan gagal disalin.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={exportPng}>
        <ImageDown aria-hidden />
        Unduh PNG
      </Button>
      <Button variant="outline" size="sm" onClick={exportCsv}>
        <FileDown aria-hidden />
        Unduh CSV
      </Button>
      <Button variant="ghost" size="sm" onClick={copyLink}>
        {copied ? <Check aria-hidden /> : <LinkIcon aria-hidden />}
        Salin tautan
      </Button>
      {/* Announces the result of each action to screen readers */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  );
}
