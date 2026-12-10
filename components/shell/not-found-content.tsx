import Link from "next/link";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/provinsi", label: "Profil provinsi" },
  { href: "/metodologi", label: "Metodologi" },
];

/** Message and links for an address that does not exist. Used by both not-found pages. */
export function NotFoundContent() {
  return (
    <div className="flex max-w-prose flex-col gap-4 py-12">
      <p className="text-sm font-medium text-muted-foreground">Galat 404</p>
      <h1 className="text-heading font-semibold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="text-muted-foreground">
        Alamat ini tidak ada di Benang Merah. Periksa lagi alamatnya, atau buka salah satu halaman di bawah.
      </p>
      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="underline underline-offset-4 hover:text-muted-foreground">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
