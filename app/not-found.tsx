import type { Metadata } from "next";
import { NotFoundContent } from "@/components/shell/not-found-content";
import { SiteLogo } from "@/components/shell/site-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

// Any address that matches no route. It has no app shell, so it brings its own small header.
export default function NotFound() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-page items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <SiteLogo />
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-page flex-1 px-4 sm:px-6 lg:px-8">
        <NotFoundContent />
      </main>
    </>
  );
}
