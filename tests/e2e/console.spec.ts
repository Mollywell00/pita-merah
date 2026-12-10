import { type Page, expect, test } from "@playwright/test";

// No page logs an error: hydration mismatches, uncaught exceptions, and React warnings all fail here.
// Playwright runs Chromium without extensions, so an error in this test comes from the app itself.
const PATHS = [
  "/",
  "/dashboard",
  "/dashboard?provinsi=3200&periode=2022",
  "/tema/pasar-kerja",
  "/tema/kesejahteraan",
  "/tema/daya-beli",
  "/tema/ekonomi-daerah?provinsi=9500",
  "/provinsi",
  "/provinsi/3200",
  "/bandingkan?a=3200&b=5100",
  "/metodologi",
  "/kalender",
  "/design-system",
];

const NOT_FOUND_PATHS = ["/tema/tidak-ada", "/provinsi/0000", "/halaman-yang-tidak-ada"];

// The browser logs this for the document of a 404 page. It is the expected status, not an error.
const EXPECTED_404 = /Failed to load resource: the server responded with a status of 404/;

/** Collects console errors and warnings, and uncaught exceptions, from now on. */
function collectErrors(page: Page, allow404 = false): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() !== "error" && message.type() !== "warning") return;
    if (allow404 && EXPECTED_404.test(message.text())) return;
    errors.push(`[${message.type()}] ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`[pageerror] ${error.message}`));
  return errors;
}

/** Waits for hydration and lazy content, so late errors are caught too. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
}

test.describe("console", () => {
  test("pages load without errors", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    for (const path of PATHS) {
      await page.goto(path);
      await settle(page);
      expect(errors, path).toEqual([]);
    }
  });

  test("not-found pages load without errors other than the 404 status", async ({ page }) => {
    const errors = collectErrors(page, true);
    for (const path of NOT_FOUND_PATHS) {
      await page.goto(path);
      await settle(page);
      expect(errors, path).toEqual([]);
    }
  });

  test("client navigation through the sidebar has no errors", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "The sidebar shows only on wide screens");
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await page.goto("/dashboard");
    await settle(page);
    const sidebar = page.locator("aside");
    for (const name of [
      "Pasar kerja",
      "Kesejahteraan",
      "Daya beli",
      "Ekonomi daerah",
      "Profil provinsi",
      "Bandingkan provinsi",
      "Metodologi",
      "Kalender rilis",
      "Design system",
      "Dashboard",
    ]) {
      await sidebar.getByRole("link", { name, exact: true }).click();
      await settle(page);
      expect(errors, name).toEqual([]);
    }
  });
});
