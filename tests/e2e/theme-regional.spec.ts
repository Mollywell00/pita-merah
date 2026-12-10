import AxeBuilder from "@axe-core/playwright";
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
    await expect(
      card(page, "r10").locator('svg[data-chart-svg] [role="img"][aria-label^="Bali:"]'),
    ).toHaveCount(1);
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

  test("the R8 map loads when it scrolls into view, with legend and attribution", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const r08 = card(page, "r08");
    await r08.scrollIntoViewIfNeeded();
    const map = r08.locator("svg[data-province-map]");
    await expect(map.locator("[data-province]")).toHaveCount(38);
    await expect(r08.getByRole("list", { name: "Legenda peta" }).getByRole("listitem")).toHaveCount(5);
    await expect(r08).toContainText("© kontributor OpenStreetMap");
    // The ranking chart stays the PNG export source.
    await expect(r08.locator("svg[data-chart-svg]")).toHaveCount(1);
  });

  test("hovering a province lifts it and shows value and rank", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const r10 = card(page, "r10");
    await r10.scrollIntoViewIfNeeded();
    const java = r10.locator('[data-province="3200"]');
    await expect(java).toHaveCount(1);
    // The bounding box of a province reaches into the sea (clipped away), so aim at the land anchor.
    const anchor = await page.evaluate(async () => {
      const file = await (await fetch("/geo/provinces.json")).json();
      const province = file.provinces.find((p: { code: string }) => p.code === "3200");
      return { x: province.cx / file.width, y: province.cy / file.height };
    });
    const map = r10.locator("svg[data-province-map]");
    // Keep the map clear of the sticky header before aiming the mouse.
    await map.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const box = (await map.boundingBox())!;
    await page.mouse.move(box.x + anchor.x * box.width, box.y + anchor.y * box.height);
    await expect(r10.locator('[data-active-province="3200"]')).toHaveClass(/map-lift/);
    await expect(page.locator(".visx-tooltip")).toContainText("Jawa Barat");
    await expect(page.locator(".visx-tooltip")).toContainText(/Peringkat \d+ dari 38/);
    await page.mouse.move(0, 0);
    await expect(r10.locator("[data-active-province]")).toHaveCount(0);
  });

  test("the map works with the keyboard: one Tab stop, arrows move between provinces", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const r08 = card(page, "r08");
    await r08.scrollIntoViewIfNeeded();
    const map = r08.locator("svg[data-province-map]");
    await expect(map.locator('[data-province][tabindex="0"]')).toHaveCount(1);
    await map.locator('[data-province="1100"]').focus();
    await expect(page.locator(".visx-tooltip")).toContainText("Aceh");
    await page.keyboard.press("ArrowRight");
    await expect(map.locator('[data-province="1200"]')).toBeFocused();
    await expect(map.locator('[data-active-province="1200"]')).toHaveCount(1);
    await expect(page.locator(".visx-tooltip")).toContainText("Sumatera Utara");
    await page.keyboard.press("End");
    await expect(map.locator('[data-province="9700"]')).toBeFocused();
    await expect(map.locator('[data-province="9700"]')).toHaveAttribute(
      "aria-label",
      /^Papua Pegunungan: .+, peringkat \d+ dari 38$/,
    );
  });

  test("the province filter outlines the province on the map", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah?provinsi=5100");
    const r10 = card(page, "r10");
    await r10.scrollIntoViewIfNeeded();
    await expect(r10.locator("svg[data-province-map] [data-province]")).toHaveCount(38);
    const outline = r10.locator('svg[data-province-map] clipPath[id$="-selected"] path');
    await expect(outline).toHaveAttribute("d", /^M/);
  });

  test("the loaded map has no WCAG A/AA violations", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    for (const id of ["r08", "r10"]) {
      await card(page, id).scrollIntoViewIfNeeded();
      await expect(card(page, id).locator("svg[data-province-map] [data-province]")).toHaveCount(38);
    }
    const results = await new AxeBuilder({ page })
      .include("article#r08")
      .include("article#r10")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
});
