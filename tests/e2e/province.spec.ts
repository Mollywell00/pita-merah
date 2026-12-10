import { type Page, expect, test } from "@playwright/test";

// Tahap 3: /provinsi, /provinsi/[kode], /bandingkan.

// While a filtered section streams in, the fallback and the new content are in the DOM for a moment.
// The new content comes last and stays after the swap. After a client navigation, Next.js keeps the
// previous page in the DOM, hidden (Cache Components), so only visible cards count.
const card = (page: Page, id: string) => page.locator(`article#${id}:visible`).last();
// Navigation waits longer: the e2e workers share one CPU with the server.
const NAVIGATION = { timeout: 15_000 };

test.describe("province profile", () => {
  test("the index lists 38 provinces and opens a profile", async ({ page }) => {
    await page.goto("/provinsi");
    const links = page.locator("main").getByRole("link");
    await expect(links).toHaveCount(38);
    await links.filter({ hasText: /^Jawa Barat$/ }).click();
    await expect(page).toHaveURL(/\/provinsi\/3200$/, NAVIGATION);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("Jawa Barat");
  });

  test("shows 4 themes, 11 headline cards, and 2 national-only cards", async ({ page }) => {
    await page.goto("/provinsi/3200");
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      "Pasar kerja",
      "Kesejahteraan",
      "Daya beli",
      "Ekonomi daerah",
    ]);
    await expect(page.locator("main article")).toHaveCount(13);
    await expect(page.locator("main article", { hasText: "Data nasional" })).toHaveCount(2);
    await expect(page.locator("[data-province-strip]")).toHaveCount(17);
    await expect(card(page, "r10")).toContainText(/Jawa Barat, peringkat \d+ dari 38\. Indonesia: Rp/);
  });

  test("the rank matches the answer on the theme page", async ({ page }) => {
    await page.goto("/provinsi/5100");
    const profile = await card(page, "r10").textContent();
    const rank = /Bali, peringkat (\d+) dari 38/.exec(profile ?? "")?.[1];
    expect(rank).toBeDefined();
    await card(page, "r10")
      .getByRole("link", { name: /Lihat grafik lengkap/ })
      .click();
    await expect(page).toHaveURL(/\/tema\/ekonomi-daerah\?provinsi=5100#r10$/, NAVIGATION);
    await expect(card(page, "r10")).toContainText(`peringkat ${rank} dari 38 provinsi`);
  });

  test("the province filter opens another profile", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "Same logic on mobile");
    await page.goto("/provinsi/3200");
    await page.getByRole("combobox", { name: "Provinsi: Jawa Barat" }).click();
    await page.getByPlaceholder("Cari provinsi…").fill("bali");
    await page.getByRole("option", { name: "Bali" }).click();
    await expect(page).toHaveURL(/\/provinsi\/5100$/, NAVIGATION);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("Bali");
    const nav = page.getByRole("navigation", { name: "Navigasi utama" });
    await expect(nav.getByRole("link", { name: "Ekonomi daerah" })).toHaveAttribute(
      "href",
      "/tema/ekonomi-daerah?provinsi=5100",
    );
  });

  test("the period filter applies, with a message for years without data", async ({ page }) => {
    await page.goto("/provinsi/3200?periode=2016");
    await expect(card(page, "r08")).toContainText("Data untuk 2016 tidak tersedia. Pilih tahun 2018–");
    await expect(card(page, "r10")).toContainText("PDRB per kapita · 2016");
  });

  test("strip dots work with the keyboard", async ({ page }) => {
    await page.goto("/provinsi/3200");
    const strip = card(page, "r10").locator("[data-province-strip]");
    const java = strip.locator('[data-strip-key="3200"]');
    await expect(java).toHaveAttribute("tabindex", "0");
    await java.focus();
    await expect(page.locator(".visx-tooltip")).toContainText("Jawa Barat");
    await page.keyboard.press("End");
    await expect(page.locator(".visx-tooltip")).toContainText("DKI Jakarta");
    await expect(page.locator(".visx-tooltip")).toContainText("Peringkat 1 dari 38");
  });

  test("a theme page links to the profile of the chosen province", async ({ page }) => {
    await page.goto("/tema/daya-beli?provinsi=3200&periode=2025");
    await expect(page.getByRole("link", { name: "Lihat profil Jawa Barat" })).toHaveAttribute(
      "href",
      "/provinsi/3200?periode=2025",
    );
    await page.goto("/tema/daya-beli");
    await expect(page.getByRole("link", { name: /^Lihat profil/ })).toHaveCount(0);
  });

  // Same behavior as an unknown theme: with Cache Components, notFound() streams the not-found UI
  // with a noindex tag; the status code can stay 200 (theme-page.spec.ts).
  test("an unknown province code shows the not-found page", async ({ page }) => {
    await page.goto("/provinsi/9999");
    await expect(page.getByRole("heading", { level: 1, name: "Halaman tidak ditemukan" })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
  });
});

test.describe("compare provinces", () => {
  test("starts with example pairs and no province filter in the header", async ({ page }) => {
    await page.goto("/bandingkan");
    await expect(page.getByRole("combobox", { name: /^Provinsi:/ })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "Provinsi A: belum dipilih" })).toBeVisible();
    await page.getByRole("link", { name: "Jawa Barat dan Jawa Timur" }).click();
    await expect(page).toHaveURL(/\/bandingkan\?a=3200&b=3500$/, NAVIGATION);
    await expect(card(page, "r10")).toContainText(/Jawa Barat lebih (tinggi|rendah) daripada Jawa Timur\./);
  });

  test("highlights both provinces and swaps them", async ({ page }) => {
    await page.goto("/bandingkan?a=3200&b=5100");
    const strip = card(page, "r10").locator("[data-province-strip]");
    await expect(strip.locator('[data-strip-key="3200"]')).toHaveAttribute("fill", "var(--viz-1)");
    await expect(strip.locator('[data-strip-key="5100"]')).toHaveAttribute("fill", "var(--viz-2)");
    await page.getByRole("button", { name: "Tukar provinsi A dan B" }).click();
    await expect(page).toHaveURL(/a=5100&b=3200/, NAVIGATION);
    await expect(page.getByRole("combobox", { name: "Provinsi A: Bali" })).toBeVisible();
  });

  test("keeps the period and names summed national values", async ({ page }) => {
    await page.goto("/bandingkan?a=3200&b=5100&periode=2024");
    await expect(page.getByRole("combobox", { name: "Periode: 2024" })).toBeVisible();
    await expect(card(page, "r09")).toContainText("Indonesia (jumlah):");
  });

  test("asks for another province when A and B are the same", async ({ page }) => {
    await page.goto("/bandingkan?a=3200&b=3200");
    await expect(page.getByText("Provinsi A dan B sama.")).toBeVisible();
  });
});
