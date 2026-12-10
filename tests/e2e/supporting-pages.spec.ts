import { type Page, expect, test } from "@playwright/test";

// Tahap 4: /metodologi and /kalender (4a), /dashboard (4b).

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

// After a client navigation, the previous page stays in the DOM, hidden (Cache Components).
const step = (page: Page, id: string) => page.locator(`[data-story-step="${id}"]:visible`).last();

test.describe("dashboard story", () => {
  test("shows 5 steps with numbers, periods, and sources", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dari sekolah sampai dapur");
    await expect(page.locator("[data-story-step]")).toHaveCount(5);
    await expect(page.locator("[data-story-step] h2")).toHaveText([
      /Sekolah$/,
      /Kerja$/,
      /Upah$/,
      /Harga$/,
      /Dapur$/,
    ]);
    for (const id of ["sekolah", "kerja", "upah", "harga", "dapur"]) {
      await expect(step(page, id)).toContainText("Sumber: BPS");
    }
    await expect(page.locator('[data-story-fact="r04-wage"]')).toContainText(/Indonesia · \w{3} \d{4}/);
  });

  test("follows the province filter and shows Indonesia for reference", async ({ page }) => {
    await page.goto("/dashboard?provinsi=3200");
    const wage = page.locator('[data-story-fact="r04-wage"]:visible').last();
    await expect(wage).toContainText("Jawa Barat ·");
    await expect(wage).toContainText("Indonesia: Rp");
    await expect(page.locator('[data-story-fact="r12-wage-high"]:visible').last()).toContainText(
      "Data nasional",
    );
    await expect(page.getByRole("link", { name: "Profil Jawa Barat" })).toHaveAttribute(
      "href",
      "/provinsi/3200",
    );
    await expect(page.getByRole("link", { name: "Bandingkan Jawa Barat" })).toHaveAttribute(
      "href",
      "/bandingkan?a=3200",
    );
  });

  test("a year without data says which years exist", async ({ page }) => {
    await page.goto("/dashboard?periode=2015");
    await expect(page.locator('[data-story-fact="r07-rice_price"]:visible').last()).toContainText(
      "Data untuk 2015 tidak tersedia.",
    );
  });

  test("a step links to its card with the filters", async ({ page }) => {
    await page.goto("/dashboard?provinsi=3200&periode=2025");
    const link = step(page, "upah").getByRole("link", { name: /Lihat grafik R4/ });
    await expect(link).toHaveAttribute("href", "/tema/daya-beli?provinsi=3200&periode=2025#r04");
    await link.click();
    await expect(page).toHaveURL(/\/tema\/daya-beli\?provinsi=3200&periode=2025#r04$/, NAVIGATION);
  });

  test("theme cards open the theme page", async ({ page }) => {
    await page.goto("/dashboard");
    await page.locator("main").getByRole("link", { name: "Ekonomi daerah" }).click();
    await expect(page).toHaveURL(/\/tema\/ekonomi-daerah$/, NAVIGATION);
  });
});
