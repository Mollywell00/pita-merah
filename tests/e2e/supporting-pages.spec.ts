import { type Page, expect, test } from "@playwright/test";

// Tahap 4: /metodologi and /kalender (4a), /dashboard (4b), / (4c), /design-system (4d).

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

  test("in-page links scroll smoothly, on this page only", async ({ page }, testInfo) => {
    const scrollBehavior = () =>
      page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
    await page.goto("/metodologi");
    await expect.poll(scrollBehavior).toBe("smooth");

    await page.getByRole("navigation", { name: "Di halaman ini" }).getByRole("link").last().click();
    await expect(page).toHaveURL(/#peta$/);
    await expect(page.locator("#peta")).toBeInViewport();

    // The page is left by client navigation: the smooth scrolling ends with it.
    if (testInfo.project.name === "desktop") {
      await page.locator("aside").getByRole("link", { name: "Dashboard", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard$/, NAVIGATION);
      await expect.poll(scrollBehavior).toBe("auto");
    }
  });

  test("in-page links do not scroll smoothly with prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/metodologi");
    await expect(page.locator("html")).toHaveAttribute("data-smooth-scroll", "");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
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

test.describe("landing page", () => {
  test("has the 8 parts in order and opens the dashboard", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Benang Merah");
    await expect(page.locator("main h2")).toHaveText([
      "Datanya ada, hubungannya sulit dilihat",
      "Apa yang bisa Anda lakukan",
      "Sekilas setiap tema",
      "Cara kerja",
      "Transparansi data",
      "Dibangun dengan",
      "Pembuat",
    ]);
    await page.locator("main").getByRole("link", { name: "Buka dashboard" }).first().click();
    await expect(page).toHaveURL(/\/dashboard$/, NAVIGATION);
  });

  test("each theme preview shows a number with period and source, and links to the theme", async ({
    page,
  }) => {
    await page.goto("/");
    for (const slug of ["pasar-kerja", "kesejahteraan", "daya-beli", "ekonomi-daerah"]) {
      const preview = page.locator(`[data-preview="${slug}"]`);
      await expect(preview).toContainText(/Indonesia · \S+/);
      await expect(preview).toContainText("Sumber: BPS");
    }
    await expect(page.getByRole("link", { name: "Buka tema Daya beli" })).toHaveAttribute(
      "href",
      "/tema/daya-beli",
    );
  });

  test("shows the disclaimer, the data date, and links to methodology and calendar", async ({ page }) => {
    await page.goto("/");
    const transparency = page.locator("#transparansi");
    await expect(transparency).toContainText("Bukan layanan resmi BPS.");
    await expect(transparency).toContainText(/\d+ data BPS/);
    await expect(transparency.getByRole("link", { name: "Kalender rilis" })).toHaveAttribute(
      "href",
      "/kalender",
    );
    await expect(page.locator("#cara-kerja").getByRole("link", { name: "Metodologi" })).toHaveAttribute(
      "href",
      "/metodologi",
    );
  });

  test("creator details and the source code link are filled in", async ({ page }) => {
    await page.goto("/");
    const creator = page.locator("#pembuat");
    await expect(creator).toContainText("Fahnur Qoirul Anwar");
    await expect(creator).not.toContainText("[");
    await expect(creator.getByRole("link", { name: "fahnurqoirul15@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:fahnurqoirul15@gmail.com",
    );
    await expect(
      creator.getByRole("link", { name: "https://portofolio-frontend-six.vercel.app" }),
    ).toHaveAttribute("href", "https://portofolio-frontend-six.vercel.app");
    await expect(
      page.locator("#teknologi").getByRole("link", { name: "https://github.com/Mollywell00/pita-merah" }),
    ).toHaveAttribute("href", "https://github.com/Mollywell00/pita-merah");
  });
});

test.describe("design system", () => {
  test("shows the sections and the color tokens with light and dark values", async ({ page }) => {
    await page.goto("/design-system");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Design system");
    await expect(page.getByRole("navigation", { name: "Di halaman ini" }).getByRole("link")).toHaveCount(8);
    await expect(page.locator("[data-token]")).toHaveCount(33);
    const accent = page.locator('[data-token="viz-accent"]');
    await expect(accent).toContainText("#257de0");
    await expect(accent).toContainText("#338ced");
    await expect(page.locator('[data-token="status-good"]')).toContainText("sama di mode gelap");
  });

  test("in-page links scroll smoothly, on this page only", async ({ page }, testInfo) => {
    const scrollBehavior = () =>
      page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
    await page.goto("/design-system");
    await expect.poll(scrollBehavior).toBe("smooth");

    await page.getByRole("navigation", { name: "Di halaman ini" }).getByRole("link").last().click();
    await expect(page).toHaveURL(/#contoh$/);
    await expect(page.locator("#contoh")).toBeInViewport();

    // The page is left by client navigation: the smooth scrolling ends with it.
    if (testInfo.project.name === "desktop") {
      await page.locator("aside").getByRole("link", { name: "Dashboard", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard$/, NAVIGATION);
      await expect.poll(scrollBehavior).toBe("auto");
    }
  });

  test("format examples come from the formatters", async ({ page }) => {
    await page.goto("/design-system");
    const table = page.getByRole("table", { name: /Format angka dan tanggal/ });
    await expect(table.getByRole("row", { name: /Ribuan/ })).toContainText("1.234.567");
    await expect(table.getByRole("row", { name: /Bulan/ })).toContainText("Nov 2026");
  });

  test("live examples: relation card, province strip, and map", async ({ page }) => {
    await page.goto("/design-system");
    const examples = page.locator("#contoh");
    await expect(examples.locator("article#r12")).toBeVisible();
    await expect(examples.locator("article#r13 [data-province-strip]").first()).toBeVisible();
    const map = examples.locator("article#r10");
    await map.scrollIntoViewIfNeeded();
    await expect(map.locator("[data-province-map]")).toBeVisible();
    // National data: no province is chosen, so none is outlined.
    await expect(map).not.toContainText("disorot");
    await expect(map.locator("[data-selected-province]")).toHaveCount(0);
  });

  test("the empty value reads as 'Data tidak tersedia'", async ({ page }) => {
    await page.goto("/design-system");
    const row = page.getByRole("table", { name: /Contoh tabel/ }).getByRole("row", { name: /Papua Selatan/ });
    await expect(row).toContainText("Data tidak tersedia");
  });
});

test.describe("global filters", () => {
  test("are not shown on methodology, calendar, and design system, also in the static HTML", async ({
    page,
  }) => {
    for (const path of ["/metodologi", "/kalender", "/design-system"]) {
      const html = await (await page.request.get(path)).text();
      expect(html, path).not.toContain('aria-label="Filter global"');
      await page.goto(path);
      await expect(page.getByRole("group", { name: "Filter global" }), path).toHaveCount(0);
    }
  });

  test("stay on the dashboard, and the compare page shows only the period", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("combobox", { name: /^Provinsi/ })).toBeVisible();
    const html = await (await page.request.get("/bandingkan")).text();
    expect(html).toContain('aria-label="Filter global"');
    await page.goto("/bandingkan");
    const filters = page.getByRole("group", { name: "Filter global" });
    await expect(filters.getByRole("combobox", { name: /^Periode/ })).toBeVisible();
    await expect(filters.getByRole("combobox", { name: /^Provinsi/ })).toHaveCount(0);
  });
});
