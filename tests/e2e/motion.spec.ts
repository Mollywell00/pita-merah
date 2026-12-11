import { type Locator, type Page, expect, test } from "@playwright/test";

// Scroll reveal (components/shell/scroll-reveal.tsx) and chart draw animation (globals.css
// .draw-*). Timing-based, so one project is enough.

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Animation timing; one project is enough");
});

type Start = { name: string; id: string };
type Scripted = { kind: string; id: string; delay: number; firstOffset: number | null };

/**
 * Records every CSS animation that starts, and every scripted animation (Web Animations API,
 * the scroll reveal), from the first byte of the page.
 */
async function recordAnimations(page: Page) {
  await page.addInitScript(() => {
    const log: { name: string; id: string }[] = [];
    const scripted: { animation: Animation; id: string }[] = [];
    Object.assign(window, { __starts: log, __scripted: scripted });
    document.addEventListener(
      "animationstart",
      (event) => {
        const el = event.target as Element;
        log.push({ name: event.animationName, id: el.closest("[id]")?.id ?? "" });
      },
      true,
    );
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      scripted.push({ animation, id: this.closest("[id]")?.id ?? "" });
      return animation;
    };
  });
  return {
    css: () => page.evaluate(() => (window as unknown as { __starts: Start[] }).__starts),
    scripted: () =>
      page.evaluate(() =>
        (window as unknown as { __scripted: { animation: Animation; id: string }[] }).__scripted.map(
          ({ animation, id }) => ({
            kind: animation.id,
            id,
            delay: Number(animation.effect?.getTiming().delay ?? 0),
            firstOffset: (animation.effect as KeyframeEffect | null)?.getKeyframes()[0]?.computedOffset ?? null,
          }),
        ),
      ) as Promise<Scripted[]>,
  };
}

/** Records every reveal target that is on screen but nearly transparent, during the first 3 s. */
async function watchHidden(page: Page) {
  await page.addInitScript(() => {
    const hidden: string[] = [];
    (window as unknown as { __hidden: string[] }).__hidden = hidden;
    const tick = () => {
      for (const el of document.querySelectorAll(
        "#konten > * > *, [data-reveal-root] > *, .spotlight-card",
      )) {
        const rect = el.getBoundingClientRect();
        if (rect.height === 0 || rect.bottom <= 0 || rect.top >= window.innerHeight) continue;
        if (parseFloat(getComputedStyle(el).opacity) < 0.4)
          hidden.push((el.textContent ?? "").trim().slice(0, 30));
      }
      if (performance.now() < 3000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  return () => page.evaluate(() => (window as unknown as { __hidden: string[] }).__hidden);
}

const lastCard = (page: Page) => page.locator("#konten .spotlight-card").last();
const animationIds = (locator: Locator) => locator.evaluate((el) => el.getAnimations().map((a) => a.id));

test.describe("scroll reveal", () => {
  test("content on screen when a page arrives shows at once", async ({ page }) => {
    const record = await recordAnimations(page);
    const hidden = await watchHidden(page);
    for (const path of ["/metodologi", "/provinsi/3200", "/dashboard?provinsi=3200&periode=2022"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      expect(await hidden(), path).toEqual([]);
      expect(
        (await record.scripted()).filter((a) => a.kind === "reveal-rise"),
        path,
      ).toEqual([]);
    }
  });

  test("a card below the screen rises in once, and not again when it comes back", async ({ page }) => {
    const record = await recordAnimations(page);
    await page.goto("/tema/pasar-kerja");
    await page.waitForLoadState("networkidle");
    const card = lastCard(page);
    const id = await card.getAttribute("id");
    await expect.poll(() => animationIds(card)).toContain("reveal-hold");
    await expect(card).toHaveCSS("opacity", "0");

    const rises = async () =>
      (await record.scripted()).filter((a) => a.kind === "reveal-rise" && a.id === id).length;
    const draws = async () =>
      (await record.css()).filter((s) => s.name.startsWith("draw-") && s.id === id).length;
    const drawsBefore = await draws();

    await card.scrollIntoViewIfNeeded();
    await expect.poll(rises).toBe(1);
    // The hidden keyframe is the start (offset 0). At offset 1 the card would fade out and snap back.
    const rise = (await record.scripted()).find((a) => a.kind === "reveal-rise" && a.id === id);
    expect(rise?.firstOffset).toBe(0);
    // The chart in the card draws again as the card comes in.
    await expect.poll(draws).toBeGreaterThan(drawsBefore);
    await expect(card).toHaveCSS("opacity", "1");
    expect(await animationIds(card)).not.toContain("reveal-hold");

    const drawsAfter = await draws();

    // Away and back: the card stays shown, and neither the reveal nor the chart plays again.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    expect(await animationIds(card)).not.toContain("reveal-hold");
    await expect(card).toHaveCSS("opacity", "1");
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    expect(await rises()).toBe(1);
    expect(await draws()).toBe(drawsAfter);
  });

  test("cards that come in together follow each other", async ({ page }) => {
    const record = await recordAnimations(page);
    await page.goto("/provinsi/3200");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const delays = async () =>
      (await record.scripted()).filter((a) => a.kind === "reveal-rise").map((a) => a.delay);
    await expect.poll(async () => (await delays()).length).toBeGreaterThan(1);
    expect(await delays()).toEqual(expect.arrayContaining([0, 60]));
  });

  test("a table twin rises in when chosen", async ({ page }) => {
    const record = await recordAnimations(page);
    await page.goto("/tema/pasar-kerja");
    const toggle = page.locator("main").getByRole("radio", { name: "Tabel" }).first();
    await expect(async () => {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-checked", "true", { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.locator("main .reveal-mount table").first()).toBeVisible();
    await expect.poll(async () => (await record.css()).some((s) => s.name === "reveal-rise")).toBe(true);
  });
});

test.describe("chart draw animation", () => {
  for (const { path, name } of [
    { path: "/tema/daya-beli", name: "draw-line" },
    { path: "/tema/pasar-kerja", name: "draw-bar-x" },
    { path: "/tema/kesejahteraan", name: "draw-dot" },
  ]) {
    test(`${path} plays ${name}`, async ({ page }) => {
      const record = await recordAnimations(page);
      await page.goto(path);
      await page.locator("svg[data-chart-svg]").first().waitFor();
      await expect.poll(async () => (await record.css()).some((start) => start.name === name)).toBe(true);
    });
  }

  test("the map fades in when it loads", async ({ page }) => {
    const record = await recordAnimations(page);
    await page.goto("/tema/ekonomi-daerah");
    await page.locator("svg[data-province-map]").last().scrollIntoViewIfNeeded();
    await expect
      .poll(async () => (await record.css()).some((start) => start.name === "draw-fade"))
      .toBe(true);
  });
});

test.describe("reduced motion", () => {
  test("no reveal, no chart animation, and nothing hidden", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const record = await recordAnimations(page);
    for (const path of ["/metodologi", "/tema/daya-beli", "/tema/kesejahteraan"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      if (path.startsWith("/tema")) await page.locator("svg[data-chart-svg]").first().waitFor();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(lastCard(page)).toHaveCSS("opacity", "1");
      expect(await record.css(), path).toEqual([]);
      expect(await record.scripted(), path).toEqual([]);
    }
  });
});
