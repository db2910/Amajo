import { expect, test } from "@playwright/test";

// Root text, spacing and the 85rem container scale gently on wide monitors so
// content does not sit in a narrow column with large empty side margins.
// Up to 1920px the layout is unchanged (16px root, 1360px container).
const cases = [
  { width: 1440, root: 16, container: 1360 },
  { width: 1920, root: 16, container: 1360 },
  { width: 2560, root: 21, container: 1785 },
  { width: 3440, root: 21, container: 1785 },
];
const paths = [
  "/",
  "/tours",
  "/tours/kenya-wild-horizons",
  "/destinations/rwanda",
  "/services",
  "/services/gorilla-and-primate-trekking",
  "/request-a-quote",
];

for (const { width, root, container } of cases)
  test(`layout scales for ${width}px screens`, async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1200 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of paths) {
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const metrics = await page.evaluate(() => ({
        root: parseFloat(getComputedStyle(document.documentElement).fontSize),
        container: document
          .querySelector("header .mx-auto")!
          .getBoundingClientRect().width,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
      }));
      expect(metrics.root).toBeCloseTo(root, 0);
      expect(Math.abs(metrics.container - container)).toBeLessThan(2);
      expect(metrics.overflow).toBe(false);
    }
    if (width >= 2560) {
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: testInfo.outputPath(`home-${width}.png`),
        animations: "disabled",
      });
    }
  });
