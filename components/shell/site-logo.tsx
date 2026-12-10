import Link from "next/link";

// Brand red is for the logo only, never for charts (PERATURAN-PROYEK.md § 7.1).
export function SiteLogo() {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-md font-semibold tracking-tight">
      <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden>
        <path
          d="M2 16c3-8 6-8 8 0s5 8 8 0 3-6 4-6"
          fill="none"
          stroke="var(--brand)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
      <span>Benang Merah</span>
    </Link>
  );
}
