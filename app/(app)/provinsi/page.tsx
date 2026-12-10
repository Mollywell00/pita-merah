import type { Metadata } from "next";
import Link from "next/link";
import { PROVINCES } from "@/etl/config/regions";
import { provincePath } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Profil provinsi",
  description: "Pilih provinsi untuk melihat angka utama data BPS-nya.",
};

// Island groups by the first digit of the BPS province code.
const GROUPS = [
  { label: "Sumatera", prefixes: ["1", "2"] },
  { label: "Jawa", prefixes: ["3"] },
  { label: "Bali dan Nusa Tenggara", prefixes: ["5"] },
  { label: "Kalimantan", prefixes: ["6"] },
  { label: "Sulawesi", prefixes: ["7"] },
  { label: "Maluku", prefixes: ["8"] },
  { label: "Papua", prefixes: ["9"] },
] as const;

export default function ProvinceIndexPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-heading font-semibold tracking-tight">Profil provinsi</h1>
        <p className="max-w-prose text-muted-foreground">
          Pilih provinsi untuk melihat angka utamanya, posisinya di antara 38 provinsi, dan angka nasional.
        </p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GROUPS.map((group) => (
          <section
            key={group.label}
            aria-labelledby={`pulau-${group.prefixes[0]}`}
            className="flex flex-col gap-2"
          >
            <h2 id={`pulau-${group.prefixes[0]}`} className="text-sm font-medium text-muted-foreground">
              {group.label}
            </h2>
            <ul className="flex flex-col">
              {PROVINCES.filter((province) =>
                group.prefixes.some((prefix) => province.code.startsWith(prefix)),
              ).map((province) => (
                <li key={province.code}>
                  <Link
                    href={provincePath(province.code)}
                    className="flex min-h-9 items-center rounded-md px-2 text-sm hover:bg-accent"
                  >
                    {province.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
