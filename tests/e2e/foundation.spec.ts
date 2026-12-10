import { expect, test } from "@playwright/test";

test.describe("font", () => {
  test("loads IBM Plex Sans", async ({ page }) => {
    await page.goto("/dashboard");
    await page.evaluate(() => document.fonts.ready);
    const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(family).toContain("IBM Plex Sans");
  });

  // PERATURAN-PROYEK.md § 7.2: digits in tables and axes must line up.
  // The Google Fonts build of IBM Plex Sans has no "tnum"/"pnum" feature (GSUB: ccmp dnom frac liga numr),
  // but its default digits are already tabular. This test guards that behavior.
  test("has tabular digits in tables and axes", async ({ page }) => {
    await page.goto("/dashboard");
    await page.evaluate(() => document.fonts.ready);
    const widths = await page.evaluate(() => {
      const measure = (text: string, numeric: string) => {
        const span = document.createElement("span");
        span.textContent = text;
        span.style.fontVariantNumeric = numeric;
        span.style.fontSize = "40px";
        // body is a flex column: take the span out of the flow so it is only as wide as its text
        span.style.position = "absolute";
        span.style.whiteSpace = "nowrap";
        document.body.append(span);
        const width = span.getBoundingClientRect().width;
        span.remove();
        return width;
      };
      return {
        ones: measure("1111111111", "tabular-nums"),
        zeros: measure("0000000000", "tabular-nums"),
        eights: measure("8888888888", "tabular-nums"),
      };
    });
    expect(widths.ones).toBeCloseTo(widths.zeros, 0);
    expect(widths.eights).toBeCloseTo(widths.zeros, 0);
  });
});

test.describe("app shell", () => {
  test("shows the disclaimer on every page", async ({ page }) => {
    for (const path of ["/", "/dashboard"]) {
      await page.goto(path);
      await expect(page.getByRole("contentinfo").getByText("Bukan layanan resmi BPS.")).toBeVisible();
    }
  });

  test("writes the province filter to the URL and keeps it in links", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "Same logic on mobile");
    await page.goto("/dashboard");
    await page.getByRole("combobox", { name: /^Provinsi/ }).click();
    await page.getByPlaceholder("Cari provinsi…").fill("jawa barat");
    await page.getByRole("option", { name: "Jawa Barat" }).click();
    await expect(page).toHaveURL(/provinsi=3200/);
    await expect(page.getByRole("combobox", { name: "Provinsi: Jawa Barat" })).toBeVisible();
    const link = page
      .getByRole("navigation", { name: "Navigasi utama" })
      .getByRole("link", { name: "Pasar kerja" });
    await expect(link).toHaveAttribute("href", "/tema/pasar-kerja?provinsi=3200");
  });

  test("reads the filters from the URL", async ({ page }) => {
    await page.goto("/dashboard?provinsi=9400&periode=2024");
    await expect(page.getByRole("combobox", { name: "Provinsi: Papua" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Periode: 2024" })).toBeVisible();
  });

  test("toggles dark mode and remembers it", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Mode gelap" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("opens the mobile menu", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "Menu button only below lg");
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Buka menu" }).click();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Kesejahteraan" })).toBeVisible();
  });
});
