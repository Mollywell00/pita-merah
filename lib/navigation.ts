// Sidebar navigation. Pages that do not exist yet are built in Tahap 2–4 (docs/ALUR-KERJA.md § 5).

export type NavIcon =
  | "dashboard"
  | "labor"
  | "welfare"
  | "purchasing-power"
  | "regional-economy"
  | "province"
  | "compare"
  | "methodology"
  | "calendar"
  | "design-system";

export type NavItem = { label: string; href: string; icon: NavIcon };
export type NavSection = { label: string; items: readonly NavItem[] };

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    label: "Ringkasan",
    items: [{ label: "Dashboard", href: "/dashboard", icon: "dashboard" }],
  },
  {
    label: "Tema",
    items: [
      { label: "Pasar kerja", href: "/tema/pasar-kerja", icon: "labor" },
      { label: "Kesejahteraan", href: "/tema/kesejahteraan", icon: "welfare" },
      { label: "Daya beli", href: "/tema/daya-beli", icon: "purchasing-power" },
      { label: "Ekonomi daerah", href: "/tema/ekonomi-daerah", icon: "regional-economy" },
    ],
  },
  {
    label: "Wilayah",
    items: [
      { label: "Profil provinsi", href: "/provinsi", icon: "province" },
      { label: "Bandingkan provinsi", href: "/bandingkan", icon: "compare" },
    ],
  },
  {
    label: "Tentang data",
    items: [
      { label: "Metodologi", href: "/metodologi", icon: "methodology" },
      { label: "Kalender rilis", href: "/kalender", icon: "calendar" },
      { label: "Design system", href: "/design-system", icon: "design-system" },
    ],
  },
];

/** True when `pathname` is the item's page or one of its sub-pages. */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
