import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const width of [390, 768, 1440]) {
  test(`programme and portal fit a ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/light-up-trinidad/intake', (route) =>
      route.fulfill({ json: { open: true, announcement: '', siteKey: 'test' } })
    );
    await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: "window.turnstile = { render() { return 'test'; }, reset() {}, remove() {} };"
      })
    );
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
      })
    );

    await page.goto('/light-up-trinidad/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.hero-art img')).toHaveJSProperty('complete', true);
    expect(
      await page.locator('.hero-art img').evaluate((image: HTMLImageElement) => image.naturalWidth)
    ).toBeGreaterThan(0);
    await expect(page.getByRole('region', { name: 'Application form' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await page.getByRole('link', { name: 'Programme terms and FAQ' }).click();
    const target = page.getByRole('heading', { name: 'Frequently asked questions' });
    const header = page.getByRole('banner');
    const banner = (await header.boundingBox())!;
    expect((await target.boundingBox())!.y).toBeGreaterThan(banner.y + banner.height);
    const summary = page.locator('summary', { hasText: 'Do I need to pay for a domain name?' });
    await summary.focus();
    await page.keyboard.press('Space');
    await expect(page.getByText('A custom domain is optional.', { exact: false })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByText('A custom domain is optional.', { exact: false })).toBeHidden();

    if (width === 1440) {
      expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);
      const map = page.getByRole('region', {
        name: 'Interactive map of businesses in Trinidad and Tobago'
      });
      await map.scrollIntoViewIfNeeded();
      await page.getByRole('button', { name: 'Show on map' }).click();
      await expect(map.locator('.leaflet-popup')).toContainText('Slush Up');
      await expect(page.getByRole('button', { name: 'Show on map' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      await page.getByRole('button', { name: 'Show T&T' }).click();

      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.getByRole('button', { name: 'Copy referral link' }).first().click();
      await expect(page.getByText('Programme link copied.')).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        'https://thewriterco.com/light-up-trinidad/'
      );
    }

    await page.getByRole('link', { name: 'Apply now' }).first().click();
    await expect(page).toHaveURL(/\/light-up-trinidad\/apply\/$/);
    await expect(page.getByText('Applications are open.')).toBeVisible();
    await expect(page.locator('.banner.promotion')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const form = await page.getByRole('region', { name: 'Application form' }).boundingBox();
    const aside = await page
      .getByRole('complementary', { name: 'Application guidance' })
      .boundingBox();
    if (width === 1440) {
      expect(aside!.x).toBeGreaterThan(form!.x + form!.width);
      expect(form!.width / (form!.width + aside!.width)).toBeCloseTo(0.65, 2);
      expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);
    } else {
      expect(aside!.y).toBeGreaterThanOrEqual(form!.y + form!.height);
    }

    if (width >= 768) {
      const website = await page.getByLabel('Existing website').boundingBox();
      const social = await page.getByLabel('Existing social media links or handles').boundingBox();
      expect(website!.y).toBe(social!.y);
    }
    await page.getByRole('button', { name: 'Submit application' }).scrollIntoViewIfNeeded();
    expect((await header.boundingBox())!.y).toBeLessThan(0);
  });
}
