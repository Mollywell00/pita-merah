import { type Page, expect, test } from "@playwright/test";

// While a filtered card streams in, the fallback card and the new card are in the DOM for a moment.
// The new card comes last and stays after the swap.
const card = (page: Page, id: string) => page.locator(`article#${id}`).last();

test.describe("theme page /tema/daya-beli", () => {
  test("shows the 3 relation cards in order", async ({ page }) => {
    await page.goto("/tema/daya-beli");
    await expect(page.locator("article h2")).toHaveText([
      "Apakah upah naik lebih cepat dari harga?",
      "Seberapa besar beban harga pangan bagi rumah tangga?",
      "Apakah harga beras di penggilingan bergerak seiring harga pangan di pasar?",
    ]);
    await expect(card(page, "r04")).toContainText("Di Indonesia, upah nominal buruh");
    await expect(card(page, "r05")).toContainText("dari garis kemiskinan nasional");
    await expect(card(page, "r07")).toContainText("harga beras medium di penggilingan (nasional)");
  });

  test("R4 shows both lines with a legend and a keyboard tooltip", async ({ page }) => {
    await page.goto("/tema/daya-beli");
    const r04 = card(page, "r04");
    await expect(r04.getByText("Upah riil (harga 2022)").first()).toBeVisible();
    const slot = r04.locator('svg[data-chart-svg] [role="img"][tabindex="0"]');
    await slot.focus();
    await expect(page.locator(".visx-tooltip")).toContainText("Upah nominal");
    await expect(page.locator(".visx-tooltip")).toContainText("Upah riil");
    await page.keyboard.press("ArrowLeft");
    await expect(r04.locator('[role="img"][tabindex="0"]')).toBeFocused();
  });

  test("R4 shows a notice for a year before the CPI 2022 series", async ({ page }) => {
    await page.goto("/tema/daya-beli?periode=2020");
    await expect(card(page, "r04")).toContainText("Data untuk 2020 tidak tersedia. Pilih tahun 2024–2026.");
  });

  test("R5 highlights the selected province and lists Indonesia in the table", async ({ page }) => {
    await page.goto("/tema/daya-beli?provinsi=5100");
    const r05 = card(page, "r05");
    await expect(r05).toContainText(/Bali: \d+,\d{2}%\./);
    await expect(r05.locator('[role="img"][aria-label^="Bali:"]')).toHaveCount(1);
    await r05.getByRole("radio", { name: "Tabel" }).click();
    await expect(r05.getByRole("rowheader", { name: "Indonesia" })).toBeVisible();
  });

  test("R7 keeps rice national and follows the province filter for food prices", async ({ page }) => {
    await page.goto("/tema/daya-beli?provinsi=5100");
    const r07 = card(page, "r07");
    await expect(r07).toContainText("Indeks harga pangan Bali");
    await expect(r07).toContainText("Harga beras hanya tersedia untuk tingkat nasional.");
    await expect(r07.locator("figcaption")).toContainText("beras nasional dan pangan Bali");
  });
});
