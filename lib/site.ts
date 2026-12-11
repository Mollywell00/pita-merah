// Creator details and links for the landing page (/), section "Pembuat" and "Dibangun dengan".
// null = not filled in yet; the page then shows the PLACEHOLDERS text and no link.
// Links must be absolute (https://). Do not put a password, token, or other secret here.

export type SiteCreator = {
  name: string | null;
  role: string | null;
  /** Shown as a mailto: link. */
  email: string | null;
  portfolioUrl: string | null;
};

export const SITE_CREATOR: SiteCreator = {
  name: "Fahnur Qoirul Anwar",
  role: "Frontend Developer · Visualisasi Data",
  email: "fahnurqoirul15@gmail.com",
  portfolioUrl: "https://portofolio-frontend-six.vercel.app",
};

/** Public repository of this project. */
export const SOURCE_CODE_URL: string | null = "https://github.com/Mollywell00/pita-merah";

/** Placeholder text for a value that is not filled in yet. */
export const PLACEHOLDERS = {
  name: "[Nama pembuat]",
  role: "[Peran pembuat]",
  email: "[Email kontak]",
  portfolioUrl: "[Tautan portofolio]",
  sourceCode: "[Tautan GitHub]",
} as const;
