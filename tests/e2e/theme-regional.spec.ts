import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { waitForMotion } from "./motion-helpers";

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

  test("the zoom buttons enlarge, shrink, and reset the map", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const r10 = card(page, "r10");
    await r10.scrollIntoViewIfNeeded();
    const map = r10.locator("svg[data-province-map]");
    await expect(map.locator("[data-province]")).toHaveCount(38);
    const zoomIn = r10.getByRole("button", { name: "Perbesar peta" });
    const zoomOut = r10.getByRole("button", { name: "Perkecil peta" });
    const reset = r10.getByRole("button", { name: "Kembalikan ukuran peta" });
    await expect(zoomOut).toBeDisabled();
    await expect(reset).toBeDisabled();
    // A click before hydration does nothing: click until the map reports 2x.
    await expect(async () => {
      await zoomIn.click();
      await expect(map).toHaveAttribute("data-map-view", /^2 /, { timeout: 1_000 });
    }).toPass();
    await expect(r10.getByRole("status").filter({ hasText: "Peta diperbesar 2 kali" })).toHaveCount(1);
    await zoomIn.click();
    await zoomIn.click();
    await expect(map).toHaveAttribute("data-map-view", /^8 /);
    await expect(zoomIn).toBeDisabled();
    await zoomOut.click();
    await expect(map).toHaveAttribute("data-map-view", /^4 /);
    await reset.click();
    await expect(map).toHaveAttribute("data-map-view", "1 0 0");
  });

  test("zooming in on DI Yogyakarta makes it large enough to hover", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const r10 = card(page, "r10");
    await r10.scrollIntoViewIfNeeded(); // the map loads when it comes into view
    const map = r10.locator("svg[data-province-map]");
    await map.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const diy = map.locator('[data-province="3400"]');
    await expect(diy).toHaveCount(1);
    // Before zooming, DIY is smaller than the 24 px hover target (PERATURAN-PROYEK.md § 7.10).
    const small = (await diy.boundingBox())!;
    expect(Math.min(small.width, small.height)).toBeLessThan(24);
    // Double click on DIY until it is 24 px wide (4x on a desktop, 8x on a 375 px screen).
    for (const zoom of ["2", "4", "8"]) {
      const box = (await diy.boundingBox())!;
      if (Math.min(box.width, box.height) >= 24) break;
      await expect(async () => {
        const box = (await diy.boundingBox())!;
        await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
        await expect(map).toHaveAttribute("data-map-view", new RegExp(`^${zoom} `), { timeout: 1_000 });
      }).toPass();
    }
    const large = (await diy.boundingBox())!;
    expect(Math.min(large.width, large.height)).toBeGreaterThanOrEqual(24);
    const pointer = { x: large.x + large.width / 2, y: large.y + large.height / 2 };
    await page.mouse.move(pointer.x, pointer.y);
    const tooltip = page.locator(".visx-tooltip");
    await expect(tooltip).toContainText("DI Yogyakarta");
    // The tooltip sits next to the cursor, also when the map is zoomed or narrow.
    const tip = (await tooltip.boundingBox())!;
    const gap = Math.hypot(
      Math.max(tip.x - pointer.x, 0, pointer.x - (tip.x + tip.width)),
      Math.max(tip.y - pointer.y, 0, pointer.y - (tip.y + tip.height)),
    );
    expect(gap).toBeLessThan(40);
  });

  test("a zoomed map pans with a drag", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const r10 = card(page, "r10");
    await r10.scrollIntoViewIfNeeded(); // the map loads when it comes into view
    const map = r10.locator("svg[data-province-map]");
    await map.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await expect(map.locator("[data-province]")).toHaveCount(38);
    await expect(async () => {
      await r10.getByRole("button", { name: "Perbesar peta" }).click();
      await expect(map).toHaveAttribute("data-map-view", /^2 /, { timeout: 1_000 });
    }).toPass();
    const before = await map.getAttribute("data-map-view");
    // The click can scroll the page while the card rises in (scroll reveal), so center the map again.
    await map.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const box = (await map.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2 - 40, { steps: 6 });
    await page.mouse.up();
    const after = await map.getAttribute("data-map-view");
    expect(after).toMatch(/^2 /);
    expect(after).not.toBe(before);
  });

  test("+ and - zoom on the focused province, and the view follows the keyboard", async ({ page }) => {
    await page.goto("/tema/ekonomi-daerah");
    const r08 = card(page, "r08");
    await r08.scrollIntoViewIfNeeded();
    const map = r08.locator("svg[data-province-map]");
    await map.locator('[data-province="1100"]').focus();
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    await expect(map).toHaveAttribute("data-map-view", /^4 /);
    const atAceh = await map.getAttribute("data-map-view");
    // Papua Pegunungan is far east of Aceh: the view moves to it.
    await page.keyboard.press("End");
    await expect(map.locator('[data-province="9700"]')).toBeFocused();
    await expect(map).not.toHaveAttribute("data-map-view", atAceh!);
    await page.keyboard.press("0");
    await expect(map).toHaveAttribute("data-map-view", "1 0 0");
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
    await waitForMotion(page);
    const results = await new AxeBuilder({ page })
      .include("article#r08")
      .include("article#r10")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
});
