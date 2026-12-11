import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { waitForMotion } from "./motion-helpers";

const CARD = "#r12"; // R12 card on /design-system
// The download name says what the file holds: relation, region scope, period (lib/export-filename.ts).
const FILE_NAME = /^benang-merah_r12_pendidikan-dan-upah_indonesia_[a-z]{3}-\d{4}$/;

test.describe("relation card", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/design-system");
    await page.locator(`${CARD} svg[data-chart-svg]`).waitFor();
  });

  test("switches between chart and table", async ({ page }) => {
    const card = page.locator(CARD);
    await expect(card.locator("svg[data-chart-svg]")).toBeVisible();
    await expect(card.getByRole("table")).toBeHidden();

    await card.getByRole("radio", { name: "Tabel" }).click();
    await expect(card.getByRole("table")).toBeVisible();
    await expect(card.getByRole("rowheader", { name: "Universitas" })).toBeVisible();

    await card.getByRole("radio", { name: "Grafik" }).click();
    await expect(card.locator("svg[data-chart-svg]")).toBeVisible();
  });

  test("shows the tooltip on keyboard focus", async ({ page }) => {
    const bar = page.locator(`${CARD} [role="img"][aria-label^="Universitas:"]`);
    await bar.focus();
    await expect(page.locator(".visx-tooltip")).toContainText("Universitas");
    await expect(page.locator(".visx-tooltip")).toContainText(/^Rp\d/);
  });

  test("exports CSV with raw numbers", async ({ page }) => {
    const download = page.waitForEvent("download");
    await page.locator(CARD).getByRole("button", { name: "Unduh CSV" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.csv$/);
    expect(file.suggestedFilename().replace(/\.csv$/, "")).toMatch(FILE_NAME);
    const text = await (await file.createReadStream()).toArray();
    const csv = Buffer.concat(text).toString("utf8");
    expect(csv).toContain("kode_wilayah,wilayah,periode,pendidikan,upah_rupiah_per_bulan");
    expect(csv).toMatch(/9999,Indonesia,\d{4}-\d{2},Universitas,\d+/);
  });

  test("exports PNG", async ({ page }) => {
    const download = page.waitForEvent("download");
    await page.locator(CARD).getByRole("button", { name: "Unduh PNG" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.png$/);
    expect(file.suggestedFilename().replace(/\.png$/, "")).toMatch(FILE_NAME);
    const bytes = Buffer.concat(await (await file.createReadStream()).toArray());
    expect(bytes.subarray(1, 4).toString("latin1")).toBe("PNG");
  });

  test("names the PNG and the CSV of one card alike", async ({ page }) => {
    const names: string[] = [];
    for (const button of ["Unduh PNG", "Unduh CSV"]) {
      const download = page.waitForEvent("download");
      await page.locator(CARD).getByRole("button", { name: button }).click();
      names.push((await download).suggestedFilename().replace(/\.(png|csv)$/, ""));
    }
    expect(names[0]).toBe(names[1]);
  });

  test("names a cross-province file after all provinces, whatever province is selected", async ({ page }) => {
    await page.goto("/tema/kesejahteraan?provinsi=3200&periode=2023");
    const button = page.locator("#r01:visible").getByRole("button", { name: "Unduh CSV" });
    // A click before hydration does nothing: click again until the download starts.
    let name = "";
    await expect(async () => {
      const download = page.waitForEvent("download", { timeout: 1_000 });
      await button.click();
      name = (await download).suggestedFilename();
    }).toPass();
    expect(name).toBe("benang-merah_r01_pendidikan-dan-kemiskinan_38-provinsi-dan-indonesia_2023.csv");
  });
});

test.describe("accessibility (axe)", () => {
  for (const path of [
    "/",
    "/dashboard",
    "/design-system",
    "/tema/pasar-kerja",
    "/tema/kesejahteraan",
    "/tema/daya-beli",
    "/tema/ekonomi-daerah",
    "/provinsi",
    "/provinsi/3200",
    "/bandingkan",
    "/bandingkan?a=3200&b=5100",
    "/metodologi",
    "/kalender",
    // Tahap 5: sparse data, a year without data, and the not-found page
    "/provinsi/9500",
    "/dashboard?provinsi=9600&periode=2022",
    "/tema/tidak-ada",
    "/halaman-yang-tidak-ada",
  ]) {
    for (const scheme of ["light", "dark"] as const) {
      test(`${path} has no WCAG A/AA violations (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        await waitForMotion(page);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .exclude("nextjs-portal") // Next.js dev indicator
          .analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      });
    }
  }

  // Table twins are mounted only when chosen, so they need their own run (Tahap 5).
  for (const path of [
    "/tema/pasar-kerja",
    "/tema/kesejahteraan",
    "/tema/daya-beli",
    "/tema/ekonomi-daerah",
    "/provinsi/3200",
  ]) {
    for (const scheme of ["light", "dark"] as const) {
      test(`${path} table view has no WCAG A/AA violations (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(path);
        const toggles = page.locator("main").getByRole("radio", { name: "Tabel" });
        const count = await toggles.count();
        expect(count).toBeGreaterThan(0);
        // A click before hydration does nothing, so click until the toggle reports "on".
        for (let i = 0; i < count; i++) {
          const toggle = toggles.nth(i);
          await expect(async () => {
            await toggle.click();
            await expect(toggle).toHaveAttribute("aria-checked", "true", { timeout: 1_000 });
          }).toPass({ timeout: 15_000 });
        }
        await expect(page.locator("main table").first()).toBeVisible();
        await waitForMotion(page);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .exclude("nextjs-portal")
          .analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      });
    }
  }
});
