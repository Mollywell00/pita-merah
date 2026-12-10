"use client";

import { Menu } from "lucide-react";
import { type ComponentProps, type ComponentType, useState } from "react";
import { Button } from "@/components/ui/button";

/** The menu button, shared by the light trigger and the loaded sheet. */
export function MenuButton(props: ComponentProps<"button">) {
  return (
    <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Buka menu" {...props}>
      <Menu aria-hidden />
    </Button>
  );
}

type SheetModule = typeof import("./mobile-nav-sheet");
let sheetModule: Promise<SheetModule> | null = null;

function loadSheet(): Promise<SheetModule> {
  sheetModule ??= import("./mobile-nav-sheet");
  return sheetModule;
}

/**
 * Menu button and slide-in navigation for screens below lg. The first page load only has the
 * button; the dialog code loads on touch, pointer, or focus, and the menu opens on the first press.
 */
export function MobileNav() {
  const [Sheet, setSheet] = useState<ComponentType | null>(null);
  if (Sheet) return <Sheet />;
  return (
    <MenuButton
      onPointerDown={() => void loadSheet()}
      onPointerEnter={() => void loadSheet()}
      onFocus={() => void loadSheet()}
      onClick={() => {
        void loadSheet().then((module) => setSheet(() => module.MobileNavSheet));
      }}
    />
  );
}
