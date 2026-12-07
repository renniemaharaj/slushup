import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('map loads on view, lights La Brea, and supports zoom, reset, and keyboard markers', async ({
  page
}) => {
  let tileRequests = 0;
  await page.route('https://tile.openstreetmap.org/**', async (route) => {
    tileRequests += 1;
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e0e6e8"/></svg>'
    });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Reject optional', exact: true }).click();
  expect(tileRequests).toBe(0);

  const progress = page.getByRole('region', { name: 'One business at a time.' });
  await progress.scrollIntoViewIfNeeded();
  const map = page.getByRole('region', {
    name: 'Interactive map of businesses in Trinidad and Tobago'
  });
  await expect(map).toHaveAttribute('data-map-status', 'ready');
  await expect.poll(() => tileRequests).toBeGreaterThan(0);
  await expect(progress.getByRole('progressbar')).toHaveAttribute('value', '1');
  await expect(progress.getByRole('progressbar')).toHaveAttribute('max', '1000');
  await expect(progress.getByRole('list', { name: 'Businesses online' })).toContainText(
    'La Brea Village'
  );
  await expect(progress.getByRole('link', { name: 'Visit website' })).toHaveAttribute(
    'href',
    'https://slushuptt.com/'
  );
  await expect(map.getByRole('link', { name: 'OpenStreetMap contributors' })).toBeVisible();

  const marker = map.getByRole('button', { name: 'Slush Up, La Brea Village' });
  await marker.focus();
  await page.keyboard.press('Enter');
  await expect(map.locator('.leaflet-popup')).toContainText('approximate location');
  await page.getByRole('button', { name: 'Show T&T' }).click();
  await expect(map.locator('.leaflet-popup')).toHaveCount(0);

  await progress.getByRole('button', { name: 'Show on map' }).click();
  await expect(map.locator('.leaflet-popup')).toContainText('Slush Up');
  await expect(
    map.locator('.leaflet-popup a').filter({ hasText: 'Visit website' })
  ).toHaveAttribute('href', 'https://slushuptt.com/');
  await page.getByRole('button', { name: 'Show T&T' }).click();
  const beforeZoomRequests = tileRequests;
  await map.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect.poll(() => tileRequests).toBeGreaterThan(beforeZoomRequests);
  await page.getByRole('button', { name: 'Show T&T' }).click();

  expect(
    (
      await new AxeBuilder({ page })
        .include('.campaign-progress')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations
  ).toEqual([]);
});

test('map tile failure keeps the business list usable and can be retried', async ({ page }) => {
  let failing = true;
  await page.route('https://tile.openstreetmap.org/**', async (route) => {
    if (failing) {
      await route.abort();
      return;
    }

    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
    });
  });
  await page.goto('/');
  const progress = page.getByRole('region', { name: 'One business at a time.' });
  await progress.scrollIntoViewIfNeeded();
  await expect(progress.getByRole('status')).toContainText('Some map tiles couldn’t load');
  await expect(progress.getByRole('list', { name: 'Businesses online' })).toContainText('Slush Up');
  failing = false;
  await progress.getByRole('button', { name: 'Retry map tiles' }).click();
  await expect(progress.getByRole('status')).toHaveCount(0);
  await expect(progress.locator('.leaflet-tile-loaded').first()).toBeVisible();
});

test('live capacity and an approved business appear alongside the existing directory', async ({
  page
}) => {
  await page.route('**/api/light-up-trinidad/programme', (route) =>
    route.fulfill({
      json: {
        programme: {
          capacity: 20,
          occupied: 10,
          remaining: 10,
          completed: 2,
          accepted: 3,
          awaiting: 5,
          open: false,
          availability: 'suspended'
        },
        announcement: 'Intake will reopen soon.',
        businesses: [
          {
            id: 'approved-business',
            name: 'Example Books',
            village: 'Scarborough',
            website: 'https://example.com/',
            description: '',
            latitude: 11.182,
            longitude: -60.737,
            exact: false
          }
        ]
      }
    })
  );
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'
    })
  );

  await page.goto('/light-up-trinidad/');
  const capacity = page.getByRole('region', { name: 'Programme capacity' });
  await expect(capacity.getByText('10 / 20')).toBeVisible();
  await expect(capacity.getByText('Applications suspended')).toBeVisible();
  await expect(capacity.locator('.bar .completed')).toHaveAttribute('style', 'width: 10%;');
  await expect(capacity.locator('.bar .remaining')).toHaveAttribute('style', 'width: 50%;');
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '2');
  await expect(page.getByRole('progressbar')).toHaveAttribute('max', '20');
  await expect(page.getByRole('heading', { name: 'Slush Up' })).toBeVisible();

  const business = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: 'Example Books' }) });
  await business.scrollIntoViewIfNeeded();
  await business.getByRole('button', { name: 'Show on map' }).click();
  await expect(page.locator('.leaflet-popup')).toContainText('Scarborough (approximate location)');
});
