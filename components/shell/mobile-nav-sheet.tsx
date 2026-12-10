"use client";

import { Suspense, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { MenuButton } from "./mobile-nav";
import { SiteNav, SiteNavWithFilters } from "./site-nav";

/**
 * The slide-in navigation (Radix Dialog). Loaded on first use by MobileNav, so the dialog code is
 * not part of the first page load. It mounts open: the user just pressed the menu button.
 */
export function MobileNavSheet() {
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <MenuButton />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Benang Merah</SheetTitle>
          <SheetDescription className="sr-only">Navigasi utama</SheetDescription>
        </SheetHeader>
        <div className="px-1 pb-6">
          <Suspense fallback={<SiteNav onNavigate={close} />}>
            <SiteNavWithFilters onNavigate={close} />
          </Suspense>
        </div>
      </SheetContent>
    </Sheet>
  );
}
