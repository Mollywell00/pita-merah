"use client";

import { ChevronsUpDown } from "lucide-react";
import { type ComponentType, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type FilterOption = { value: string; label: string };

export type FilterComboboxProps = {
  label: string;
  value: string;
  options: readonly FilterOption[];
  onChange?: (value: string) => void;
  searchPlaceholder: string;
  /** Shown when no option is selected. */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

type TriggerProps = {
  label: string;
  selectedLabel: string | null;
  placeholder: string;
  expanded: boolean;
  disabled: boolean;
  className?: string;
} & Omit<React.ComponentProps<"button">, "disabled" | "className">;

/** The combobox button, shared by the light trigger and the loaded popover. */
export function ComboboxTrigger({
  label,
  selectedLabel,
  placeholder,
  expanded,
  disabled,
  className,
  ...props
}: TriggerProps) {
  return (
    <Button
      variant="outline"
      role="combobox"
      aria-expanded={expanded}
      aria-label={`${label}: ${selectedLabel ?? "belum dipilih"}`}
      disabled={disabled}
      className={cn("justify-between gap-2 font-normal", className)}
      {...props}
    >
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn("truncate font-medium", selectedLabel === null && "text-muted-foreground")}>
          {selectedLabel ?? placeholder}
        </span>
      </span>
      <ChevronsUpDown className="opacity-60" aria-hidden />
    </Button>
  );
}

type PopoverModule = typeof import("./filter-combobox-popover");
let popoverModule: Promise<PopoverModule> | null = null;

/** Starts loading the popover code once; later calls reuse the same promise. */
function loadPopover(): Promise<PopoverModule> {
  popoverModule ??= import("./filter-combobox-popover");
  return popoverModule;
}

/**
 * Searchable single-select filter. Fully usable with the keyboard.
 * The first page load only has the trigger button; the popover code (cmdk, Radix Popover) loads
 * when the pointer comes near or the button gets focus, and the popover opens on the first click.
 */
export function FilterCombobox(props: FilterComboboxProps) {
  const [Popover, setPopover] = useState<ComponentType<FilterComboboxProps> | null>(null);
  const { label, value, options, placeholder = "", disabled = false, className } = props;

  if (Popover) return <Popover {...props} />;

  const selected = options.find((option) => option.value === value);
  return (
    <ComboboxTrigger
      label={label}
      selectedLabel={selected?.label ?? null}
      placeholder={placeholder}
      expanded={false}
      disabled={disabled}
      className={className}
      onPointerEnter={() => void loadPopover()}
      onFocus={() => void loadPopover()}
      onClick={() => {
        void loadPopover().then((module) => setPopover(() => module.FilterComboboxPopover));
      }}
    />
  );
}
