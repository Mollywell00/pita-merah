// Creator details and links for the landing page (/), section "Pembuat" and "Dibangun dengan".
// TODO(owner): fill in these values before publishing. null = not filled in yet; the page then shows
// a clear placeholder and no link. Do not put a password, token, or other secret here.

export type SiteCreator = {
  name: string | null;
  role: string | null;
  /** Shown as a mailto: link. */
  email: string | null;
  portfolioUrl: string | null;
};

export const SITE_CREATOR: SiteCreator = {
  name: null,
  role: null,
  email: null,
  portfolioUrl: null,
};

/** Public repository of this project. */
export const SOURCE_CODE_URL: string | null = null;

/** Placeholder text for a value that is not filled in yet. */
export const PLACEHOLDERS = {
  name: "[Nama pembuat]",
  role: "[Peran pembuat]",
  email: "[Email kontak]",
  portfolioUrl: "[Tautan portofolio]",
  sourceCode: "[Tautan GitHub]",
} as const;
