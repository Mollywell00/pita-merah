import type { Page } from "@playwright/test";

/**
 * Stops all motion before an accessibility scan. Reduced motion shows the blocks that wait off
 * screen for the scroll reveal (globals.css hides them only without reduced motion), so axe checks
 * the whole page. It then waits until no animation runs: axe measures contrast with the current
 * opacity, so a scan during a fade would report a contrast that the reader never sees.
 */
export async function waitForMotion(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== "running" && !animation.pending),
  );
}
