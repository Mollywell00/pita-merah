import { expect, test } from "@playwright/test";

// Tahap 5: every page fits a 375 px screen, in light and dark mode (PERATURAN-PROYEK.md § 6).
const PATHS = [
  "/",
  "/dashboard",
  "/tema/pasar-kerja",
  "/tema/kesejahteraan",
  "/tema/daya-beli",
  "/tema/ekonomi-daerah",
  "/provinsi",
  "/provinsi/3200",
  "/provinsi/9500",
  "/bandingkan?a=3200&b=5100",
  "/metodologi",
  "/kalender",
  "/design-system",
  "/halaman-yang-tidak-ada",
];

test.describe("375 px screen", () => {
  for (const scheme of ["light", "dark"] as const) {
    test(`no page scrolls sideways (${scheme})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "Sets its own viewport; one project is enough");
      test.setTimeout(90_000);
      await page.setViewportSize({ width: 375, height: 812 });
      await page.emulateMedia({ colorScheme: scheme });
      for (const path of PATHS) {
        await page.goto(path);
        // Scroll through the page, so lazy content (the maps) is in place too.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 700) {
            window.scrollTo(0, y);
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
        });
        const { scrollWidth, clientWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(scrollWidth, path).toBeLessThanOrEqual(clientWidth);
      }
    });
  }
});
