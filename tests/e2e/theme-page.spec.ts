import { type Page, expect, test } from "@playwright/test";

// While a filtered card streams in, React keeps the fallback card (default filters) and the new card
// in the DOM together for a moment. The new card comes last and stays after the swap.
const card = (page: Page, id: string) => page.locator(`article#${id}`).last();

test.describe("theme page /tema/pasar-kerja", () => {
  test("shows the 3 relation cards in order", async ({ page }) => {
    await page.goto("/tema/pasar-kerja");
    await expect(page.getByRole("heading", { level: 1, name: "Pasar kerja" })).toBeVisible();
    const questions = page.locator("article h2");
    await expect(questions).toHaveText([
      "Lulusan jenjang apa yang tingkat penganggurannya paling tinggi?",
      "Seberapa besar beda upah antar jenjang pendidikan?",
      "Berapa banyak penduduk usia produktif dibanding penduduk yang ditanggung?",
    ]);
  });

  test("is reachable from the sidebar", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes("mobile"), "sidebar is hidden on mobile");
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "Pasar kerja" }).first().click();
    await expect(page).toHaveURL(/\/tema\/pasar-kerja/);
  });

  test("the period filter changes the R12 period", async ({ page }) => {
    await page.goto("/tema/pasar-kerja?periode=2024");
    await expect(card(page, "r12")).toContainText("Agustus 2024");
    await page.goto("/tema/pasar-kerja?periode=2025");
    await expect(card(page, "r12")).toContainText("Agustus 2025");
  });

  test("a year without data shows a notice instead of an empty chart", async ({ page }) => {
    await page.goto("/tema/pasar-kerja?periode=2018");
    await expect(card(page, "r12")).toContainText("Data untuk 2018 tidak tersedia");
    await expect(page.locator("#r12 svg[data-chart-svg]")).toHaveCount(0);
  });

  test("the province filter highlights the province in R13", async ({ page }) => {
    await page.goto("/tema/pasar-kerja?provinsi=3200");
    const r13 = card(page, "r13");
    await expect(r13).toContainText("Di Jawa Barat, angkanya");
    await expect(r13).toContainText("disorot: Jawa Barat");
    await expect(page.locator("article#r13")).toHaveCount(1);
    const bar = r13.locator('[role="img"][aria-label^="Jawa Barat:"]');
    await expect(bar).toHaveCount(1);
  });

  test("other themes show 'Segera hadir' cards with their questions", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    await expect(page.locator("article")).toHaveCount(3);
    await expect(page.locator("#r08")).toContainText(
      "Provinsi mana yang menghasilkan padi terbanyak per penduduk?",
    );
    await expect(page.locator("#r08")).toContainText("Segera hadir");
  });

  // With Cache Components, notFound() inside a page streams the not-found UI with status 200
  // and a noindex tag (node_modules/next/dist/docs/app/api-reference/file-conventions/loading.md).
  test("unknown theme shows the not-found page", async ({ page }) => {
    await page.goto("/tema/tidak-ada");
    await expect(page.getByText("This page could not be found.")).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
  });
});
