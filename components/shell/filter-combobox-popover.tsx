"use client";

import { Check } from "lucide-react";
import { useState } from "react";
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
import { ComboboxTrigger, type FilterComboboxProps } from "./filter-combobox";

/**
 * The full combobox (Popover + Command). Loaded on first use by FilterCombobox, so cmdk and the
 * popover code are not part of the first page load. It mounts open: the user just activated it.
 */
export function FilterComboboxPopover({
  label,
  value,
  options,
  onChange,
  searchPlaceholder,
  placeholder = "",
  disabled = false,
  className,
}: FilterComboboxProps) {
  const [open, setOpen] = useState(true);
  const selected = options.find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ComboboxTrigger
          label={label}
          selectedLabel={selected?.label ?? null}
          placeholder={placeholder}
          expanded={open}
          disabled={disabled}
          className={className}
        />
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
