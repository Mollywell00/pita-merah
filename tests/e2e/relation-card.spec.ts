import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const CARD = "#r12"; // R12 card on /design-system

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
    expect(file.suggestedFilename()).toBe("r12.csv");
    const text = await (await file.createReadStream()).toArray();
    const csv = Buffer.concat(text).toString("utf8");
    expect(csv).toContain("kode_wilayah,wilayah,periode,pendidikan,upah_rupiah_per_bulan");
    expect(csv).toMatch(/9999,Indonesia,\d{4}-\d{2},Universitas,\d+/);
  });

  test("exports PNG", async ({ page }) => {
    const download = page.waitForEvent("download");
    await page.locator(CARD).getByRole("button", { name: "Unduh PNG" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("r12.png");
    const bytes = Buffer.concat(await (await file.createReadStream()).toArray());
    expect(bytes.subarray(1, 4).toString("latin1")).toBe("PNG");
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
  ]) {
    for (const scheme of ["light", "dark"] as const) {
      test(`${path} has no WCAG A/AA violations (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .exclude("nextjs-portal") // Next.js dev indicator
          .analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      });
    }
  }
});
