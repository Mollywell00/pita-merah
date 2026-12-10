import type { Metadata } from "next";
import { NotFoundContent } from "@/components/shell/not-found-content";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

// notFound() from a page inside the app shell (unknown theme or province code).
export default function AppNotFound() {
  return <NotFoundContent />;
}
