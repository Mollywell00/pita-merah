import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

// Placeholder for Tahap 1. The full dashboard ("Dari Sekolah sampai Dapur") is built in Tahap 4.
export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-heading font-semibold tracking-tight">Dashboard</h1>
      <p className="max-w-prose text-muted-foreground">
        Lihat hubungan antar data statistik Indonesia. Pilih provinsi dan periode di bagian atas halaman.
      </p>
    </div>
  );
}
