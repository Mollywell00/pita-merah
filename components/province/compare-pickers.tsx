"use client";

// The two province pickers of /bandingkan. The colored dot is the legend: A = --viz-1, B = --viz-2,
// the same colors as the highlighted dots in every strip chart below.
// The current query arrives as a prop (no useSearchParams), so the static fallback can render it too.

import { ArrowLeftRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { FilterCombobox, type FilterOption } from "@/components/shell/filter-combobox";
import { Button } from "@/components/ui/button";
import { PROVINCES } from "@/etl/config/regions";
import { type ComparePair, compareHref } from "@/lib/filters";

const OPTIONS: readonly FilterOption[] = PROVINCES.map((province) => ({
  value: province.code,
  label: province.name,
}));
const CONTENT_ID = "konten"; // <main> in app/(app)/layout.tsx

type ComparePickersProps = ComparePair & {
  /** Current query string, so the period filter is kept. */
  current: string;
  disabled?: boolean;
};

export function ComparePickers({ a, b, current, disabled = false }: ComparePickersProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Dims the page content while the new pair loads (PERATURAN-PROYEK.md rule 17).
  useEffect(() => {
    const content = document.getElementById(CONTENT_ID);
    if (!content) return;
    content.toggleAttribute("data-pending", pending);
    content.setAttribute("aria-busy", String(pending));
  }, [pending]);

  function go(pair: ComparePair) {
    startTransition(() => router.replace(compareHref(current, pair), { scroll: false }));
  }

  return (
    <div role="group" aria-label="Pilih dua provinsi" className="flex flex-wrap items-center gap-2">
      <Picker
        label="Provinsi A"
        color="var(--viz-1)"
        value={a}
        onChange={(code) => go({ a: code, b })}
        disabled={disabled}
      />
      <Button
        variant="outline"
        size="icon"
        aria-label="Tukar provinsi A dan B"
        onClick={() => go({ a: b, b: a })}
        disabled={disabled || a === null || b === null}
      >
        <ArrowLeftRight aria-hidden />
      </Button>
      <Picker
        label="Provinsi B"
        color="var(--viz-2)"
        value={b}
        onChange={(code) => go({ a, b: code })}
        disabled={disabled}
      />
    </div>
  );
}

type PickerProps = {
  label: string;
  color: string;
  value: string | null;
  onChange: (code: string) => void;
  disabled: boolean;
};

function Picker({ label, color, value, onChange, disabled }: PickerProps) {
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <span className="size-3 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
      <FilterCombobox
        label={label}
        value={value ?? ""}
        options={OPTIONS}
        onChange={onChange}
        searchPlaceholder="Cari provinsi…"
        placeholder="Pilih"
        disabled={disabled}
        className="flex-1 sm:w-64 sm:flex-none"
      />
    </div>
  );
}
