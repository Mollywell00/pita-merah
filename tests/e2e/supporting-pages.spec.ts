import { expect, test } from "@playwright/test";

// Tahap 4a: /metodologi and /kalender.

const NAVIGATION = { timeout: 15_000 };

test.describe("methodology", () => {
  test("shows the sections, a method card per relation, and the map license", async ({ page }) => {
    await page.goto("/metodologi");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Metodologi");
    await expect(page.getByRole("navigation", { name: "Di halaman ini" }).getByRole("link")).toHaveCount(6);
    await expect(page.locator("main article[id^='metode-r']")).toHaveCount(13);
    await expect(page.locator("#metode-r04")).toContainText("IHK 2022 = 100");
    await expect(page.getByText("Hubungan bukan sebab-akibat.")).toBeVisible();
    await expect(page.getByRole("link", { name: /lisensi ODbL/ })).toHaveAttribute("target", "_blank");
  });

  test("a method card links to its relation card", async ({ page }) => {
    await page.goto("/metodologi");
    await page
      .locator("#metode-r10")
      .getByRole("link", { name: /Lihat kartu/ })
      .click();
    await expect(page).toHaveURL(/\/tema\/ekonomi-daerah#r10$/, NAVIGATION);
  });
});

test.describe("release calendar", () => {
  test("lists every indicator with cadence and BPS update date", async ({ page }) => {
    await page.goto("/kalender");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kalender rilis");
    const table = page.getByRole("table");
    const count = Number((await page.getByRole("heading", { level: 2 }).textContent())?.match(/\d+/)?.[0]);
    expect(count).toBeGreaterThan(20);
    await expect(table.locator("tbody tr")).toHaveCount(count);
    await expect(table.getByRole("row", { name: /Persentase penduduk miskin/ })).toContainText(
      "Maret dan September",
    );
    await expect(table.getByRole("row", { name: /Persentase penduduk miskin/ })).toContainText(
      "R1, R3, R6, R11",
    );
  });

  test("links to the official BPS calendar in a new tab, and does not guess dates", async ({ page }) => {
    await page.goto("/kalender");
    const link = page.getByRole("link", { name: /Rencana Terbit BPS/ });
    await expect(link).toHaveAttribute("href", "https://www.bps.go.id/id/arc");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(page.getByText("Benang Merah tidak menebak tanggal rilis.", { exact: false })).toBeVisible();
  });

  test("the sidebar opens the calendar", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "Kalender rilis" }).first().click();
    await expect(page).toHaveURL(/\/kalender$/, NAVIGATION);
  });
});
