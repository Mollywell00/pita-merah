import { type Page, expect, test } from "@playwright/test";

// While a filtered card streams in, the fallback card and the new card are in the DOM for a moment.
// The new card comes last and stays after the swap.
const card = (page: Page, id: string) => page.locator(`article#${id}`).last();

test.describe("theme page /tema/ekonomi-daerah", () => {
  test("shows the 3 relation cards in order", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    await expect(page.locator("article h2")).toHaveText([
      "Provinsi mana yang menghasilkan padi terbanyak per penduduk?",
      "Apakah provinsi yang lebih banyak dikunjungi wisatawan cenderung punya ekonomi lebih besar?",
      "Seberapa jauh beda PDRB per kapita antar provinsi?",
    ]);
    await expect(card(page, "r08")).toContainText("menghasilkan padi terbanyak per penduduk:");
    await expect(card(page, "r09")).toContainText(/koefisien korelasi -?\d,\d{2}, \d+ provinsi/);
    await expect(card(page, "r10")).toContainText(/kali provinsi terendah/);
  });

  test("the province filter highlights the province in R8 and R10", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah?provinsi=5100");
    await expect(card(page, "r08")).toContainText(
      /Bali: \d+,\d kg per orang, peringkat \d+ dari \d+ provinsi\./,
    );
    await expect(card(page, "r10")).toContainText(
      /Bali: Rp.+ dari angka nasional\), peringkat \d+ dari 38 provinsi\./,
    );
    await expect(card(page, "r10").locator('[role="img"][aria-label^="Bali:"]')).toHaveCount(1);
  });

  test("R9 bubbles show the size in the keyboard tooltip", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const dot = card(page, "r09").locator('svg[data-chart-svg] [role="img"][tabindex="0"]');
    await dot.focus();
    await expect(page.locator(".visx-tooltip")).toContainText("TPK hotel bintang");
    await expect(card(page, "r09")).toContainText("Ukuran lingkaran: TPK hotel bintang");
  });

  test("R8 shows a notice for a year before the production series", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah?periode=2016");
    await expect(card(page, "r08")).toContainText("Data untuk 2016 tidak tersedia. Pilih tahun 2018–2025.");
    await expect(card(page, "r10")).toContainText("Pada 2016");
  });

  test("R10 table lists Indonesia first", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const r10 = card(page, "r10");
    await r10.getByRole("radio", { name: "Tabel" }).click();
    await expect(r10.getByRole("rowheader").first()).toHaveText("Indonesia");
  });
});
