import { expect, test } from '@playwright/test';

test('remaining spots count down from the goal when the offer enters view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const remaining = page.locator('.remaining-spots');
  await expect(remaining).toHaveAttribute('data-value', '1000');
  await remaining.scrollIntoViewIfNeeded();
  await expect(remaining).toHaveAttribute('data-value', '999');
  await expect(remaining.locator('.digits')).toHaveText('999');
  await remaining.scrollIntoViewIfNeeded();
  await expect(remaining).toHaveAttribute('data-value', '999');
});

test('campaign progress is accurate with reduced motion and without JavaScript', async ({
  page,
  browser
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/light-up-trinidad/');
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');

  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const staticPage = await context.newPage();
    await staticPage.goto('/light-up-trinidad/');
    await expect(staticPage.getByRole('progressbar')).toHaveAttribute('value', '1');
    await expect(staticPage.getByRole('progressbar')).toHaveAttribute('max', '1000');
  } finally {
    await context.close();
  }
});
