import { type Page, expect, test } from "@playwright/test";

// While a filtered card streams in, the fallback card and the new card are in the DOM for a moment.
// The new card comes last and stays after the swap.
const card = (page: Page, id: string) => page.locator(`article#${id}`).last();

test.describe("theme page /tema/kesejahteraan", () => {
  test("shows the 4 relation cards in order", async ({ page }) => {
    await page.goto("/tema/kesejahteraan");
    await expect(page.locator("article h2")).toHaveText([
      /rata-rata lama sekolah/,
      "Apakah kemiskinan dan pengangguran bergerak searah?",
      /NTP lebih tinggi/,
      /tumbuh lebih cepat/,
    ]);
    await expect(card(page, "r01")).toContainText(/koefisien korelasi -?\d,\d{2}, \d+ provinsi/);
  });

  test("the province filter highlights and names the province in R1", async ({ page }) => {
    await page.goto("/tema/kesejahteraan?provinsi=3200");
    const r01 = card(page, "r01");
    await expect(r01).toContainText("Jawa Barat:");
    await expect(page.locator("article#r01")).toHaveCount(1);
    await expect(r01.locator('[role="img"][aria-label^="Jawa Barat:"]')).toHaveCount(1);
  });

  test("scatter dots show the tooltip on keyboard focus", async ({ page }) => {
    await page.goto("/tema/kesejahteraan");
    const dot = card(page, "r01").locator('svg[data-chart-svg] [role="img"][tabindex="0"]');
    await dot.focus();
    await expect(page.locator(".visx-tooltip")).toContainText("Rata-rata lama sekolah");
    await page.keyboard.press("ArrowRight");
    await expect(card(page, "r01").locator('[role="img"][tabindex="0"]')).toBeFocused();
  });

  test("R3 follows the province filter", async ({ page }) => {
    await page.goto("/tema/kesejahteraan?provinsi=5100");
    await expect(card(page, "r03")).toContainText("Di Bali, persentase penduduk miskin");
    await expect(card(page, "r03").locator("figcaption").first()).toContainText("Bali");
  });

  test("R6 shows a notice for a year without NTP data", async ({ page }) => {
    await page.goto("/tema/kesejahteraan?periode=2016");
    await expect(card(page, "r06")).toContainText("Data untuk 2016 tidak tersedia. Pilih tahun 2019–2025.");
    await expect(card(page, "r01")).toContainText("Pada 2016");
  });

  test("R11 table lists Indonesia and the change in points", async ({ page }) => {
    await page.goto("/tema/kesejahteraan");
    const r11 = card(page, "r11");
    await r11.getByRole("radio", { name: "Tabel" }).click();
    await expect(r11.getByRole("rowheader", { name: "Indonesia" })).toBeVisible();
    await expect(r11.getByRole("table")).toContainText(/[+-]\d,\d{2} poin/);
  });
});
