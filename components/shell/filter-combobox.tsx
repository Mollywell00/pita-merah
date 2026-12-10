"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type FilterOption = { value: string; label: string };

type FilterComboboxProps = {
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

/** Searchable single-select filter (Popover + Command). Fully usable with the keyboard. */
export function FilterCombobox({
  label,
  value,
  options,
  onChange,
  searchPlaceholder,
  placeholder = "",
  disabled = false,
  className,
}: FilterComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={`${label}: ${selected?.label ?? "belum dipilih"}`}
          disabled={disabled}
          className={cn("justify-between gap-2 font-normal", className)}
        >
          <span className="flex min-w-0 items-baseline gap-1.5">
            <span className="text-muted-foreground">{label}</span>
            <span className={cn("truncate font-medium", !selected && "text-muted-foreground")}>
              {selected?.label ?? placeholder}
            </span>
          </span>
          <ChevronsUpDown className="opacity-60" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>Tidak ada hasil.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.label}
                  onSelect={() => {
                    onChange?.(option.value);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn("size-4", option.value === value ? "opacity-100" : "opacity-0")}
                    aria-hidden
                  />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
