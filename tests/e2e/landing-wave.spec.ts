import { expect, test } from "@playwright/test";

// Wave band under the landing hero (components/landing/wave-background.tsx).
// No text may sit on the waves: a tint under muted text would drop its contrast below 4.5:1.

test.describe("landing wave background", () => {
  test("is decorative, full width, and under no text", async ({ page }) => {
    await page.goto("/");
    const wave = page.locator("[data-wave-background]");
    await expect(wave).toHaveAttribute("aria-hidden", "true");
    await expect(wave).toBeVisible();

    const box = await wave.boundingBox();
    if (!box) throw new Error("No wave box");
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    expect(box.x).toBeLessThanOrEqual(0);
    expect(box.x + box.width).toBeGreaterThanOrEqual(width);

    // Every text line on the page ends above the band or starts below it.
    const overlaps = await page.evaluate(
      ({ top, bottom }) => {
        const hits: string[] = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent?.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const rect of range.getClientRects()) {
            if (rect.height > 0 && rect.bottom > top && rect.top < bottom) hits.push(node.textContent.trim());
          }
        }
        return hits;
      },
      { top: box.y, bottom: box.y + box.height },
    );
    expect(overlaps).toEqual([]);
  });
});
