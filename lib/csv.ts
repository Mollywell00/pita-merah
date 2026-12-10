// CSV export (RFC 4180). Numbers keep full precision with a dot decimal; null becomes an empty cell.

export type CsvCell = string | number | null;
export type CsvData = { header: readonly string[]; rows: readonly (readonly CsvCell[])[] };

function escapeCell(cell: CsvCell): string {
  if (cell === null) return "";
  const text = String(cell);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv({ header, rows }: CsvData): string {
  return [header, ...rows].map((row) => row.map(escapeCell).join(",")).join("\r\n") + "\r\n";
}

/** UTF-8 byte order mark: spreadsheet apps then read "Rp" and accents correctly. */
export const CSV_BOM = "﻿";
