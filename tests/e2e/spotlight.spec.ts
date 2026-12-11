import { type Page, expect, test } from "@playwright/test";

// Cursor spotlight (components/theme/cursor-spotlight.tsx): mouse only, off with reduced motion.

/** Moves the mouse to (x, y) until the spotlight reacts: the listener attaches after hydration. */
async function moveUntilActive(page: Page, x: number, y: number) {
  const layer = page.locator(".cursor-spotlight");
  await expect(async () => {
    await page.mouse.move(x - 1, y - 1);
    await page.mouse.move(x, y);
    await expect(layer).toHaveAttribute("data-active", "", { timeout: 500 });
  }).toPass();
}

/**
 * The first card that stays: /dashboard first shows the PPR fallback, then hides it when the
 * streamed content arrives. Wait for the stream, or the test may pick a card that disappears.
 */
async function firstCard(page: Page) {
  await page.waitForLoadState("networkidle");
  return page.locator(".spotlight-card:visible").first();
}

async function hoverFirstCard(page: Page) {
  const card = await firstCard(page);
  const box = await card.boundingBox();
  if (!box) throw new Error("No visible spotlight card");
  await moveUntilActive(page, box.x + 40, box.y + 30);
  return card;
}

test.describe("cursor spotlight", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "Mouse behaviour; one project is enough");
  });

  // Strengths per mode, as in globals.css (--spot-page, --spot-card).
  const STRENGTH = { light: { page: "0.12", card: "0.14" }, dark: { page: "0.18", card: "0.2" } };

  for (const scheme of ["light", "dark"] as const) {
    test(`follows the mouse on the page and inside the hovered card (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/dashboard");
      const layer = page.locator(".cursor-spotlight");
      await expect(layer).toHaveCSS("display", "block");
      const card = await hoverFirstCard(page);

      await expect(layer).toHaveAttribute("data-active", "");
      // The card light sits where the cursor is, in card coordinates.
      const position = () =>
        card.evaluate((el: HTMLElement) => [
          el.style.getPropertyValue("--card-x"),
          el.style.getPropertyValue("--card-y"),
        ]);
      await expect.poll(position).toEqual(["40px", "30px"]);
      // Computed values: radius, position, and the light after the fade-in.
      const { page: pageAlpha, card: cardAlpha } = STRENGTH[scheme];
      await expect(card).toHaveCSS(
        "background-image",
        new RegExp(String.raw`^radial-gradient\(400px at 40px 30px, oklab\(.+ / ${cardAlpha}\)`),
      );
      await expect(layer).toHaveCSS(
        "background-image",
        new RegExp(String.raw`^radial-gradient\(320px at .+, oklab\(.+ / ${pageAlpha}\)`),
      );
      // The edge light on the border fades in.
      await expect.poll(() => card.evaluate((el) => getComputedStyle(el, "::before").opacity)).toBe("1");
    });
  }

  test("the edge light is off when the card is not hovered", async ({ page }) => {
    await page.goto("/dashboard");
    const card = await firstCard(page);
    await moveUntilActive(page, 5, 5);
    expect(await card.evaluate((el) => getComputedStyle(el, "::before").opacity)).toBe("0");
  });

  test("hides the page light when the mouse leaves the window", async ({ page }) => {
    await page.goto("/");
    await moveUntilActive(page, 200, 200);
    const layer = page.locator(".cursor-spotlight");
    await page.evaluate(() =>
      document.documentElement.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" })),
    );
    await expect(layer).not.toHaveAttribute("data-active");
  });

  test("is off with prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/dashboard");
    const card = await firstCard(page);
    await card.hover();
    await expect(page.locator(".cursor-spotlight")).toHaveCSS("display", "none");
    await expect(page.locator(".cursor-spotlight")).not.toHaveAttribute("data-active");
    await expect(card).toHaveCSS("background-image", "none");
  });
});

test.describe("cursor spotlight on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("is off", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "Sets its own device; one project is enough");
    await page.goto("/dashboard");
    await expect(page.locator(".cursor-spotlight")).toHaveCSS("display", "none");
    await expect(page.locator(".spotlight-card").first()).toHaveCSS("background-image", "none");
  });
});
