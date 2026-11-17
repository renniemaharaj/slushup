import { expect, test } from '@playwright/test';

for (const width of [390, 768, 1440]) {
  test(`portfolio visual regression at ${width}px`, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-11-17T12:00:00-04:00') });
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.banner.promotion')).toBeVisible();
    await expect(page.locator('.banner.cookie')).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await document.querySelector<HTMLImageElement>('.portrait-frame img')?.decode();
    });
    await expect(page).toHaveScreenshot(`homepage-${width}.png`, {
      animations: 'disabled',
      maxDiffPixelRatio: 0.001
    });
  });
}
