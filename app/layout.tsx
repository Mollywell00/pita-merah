import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { ScrollReveal } from "@/components/shell/scroll-reveal";
import { CursorSpotlight } from "@/components/theme/cursor-spotlight";
import { ThemeScript } from "@/components/theme/theme-script";
import { ThemeSync } from "@/components/theme/theme-sync";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Benang Merah — hubungan antar data statistik Indonesia",
    template: "%s · Benang Merah",
  },
  description:
    "13 relasi data BPS dalam 4 tema: pasar kerja, kesejahteraan, daya beli, dan ekonomi daerah. Bukan layanan resmi BPS.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The theme script changes the class before hydration, so React must not warn about it.
    // data-scroll-behavior: Next.js skips smooth scrolling on route changes (see globals.css).
    <html
      lang="id"
      className={`${plexSans.variable} h-full`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-full flex-col">
        <ThemeSync />
        <CursorSpotlight />
        <ScrollReveal />
        {children}
      </body>
    </html>
  );
}
