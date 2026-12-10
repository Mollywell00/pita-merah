"use client";

import { Menu } from "lucide-react";
import { Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SiteNav, SiteNavWithFilters } from "./site-nav";

/** Menu button and slide-in navigation for screens below lg. */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Buka menu">
          <Menu aria-hidden />
        </Button>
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
