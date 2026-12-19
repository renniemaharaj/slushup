import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { projects } from '../src/lib/content/projects';
import { policies } from '../src/lib/content/policies';

for (const width of [360, 390, 768, 1024, 1440, 1920]) {
  test(`portfolio stays within the viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const failures: string[] = [];
    page.on('pageerror', (error) => failures.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('RennieMaharaj.');
    await page.locator('#contact').scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            [...document.images].filter((image) => image.complete && image.naturalWidth === 0)
              .length
        )
      )
      .toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    expect(failures).toEqual([]);
    await expect(page.locator('a[href*="instagram"]')).toHaveCount(0);
    const phone = page.locator('#contact a[href="tel:+18683799523"]');
    await expect(phone).toBeVisible();
    await expect(phone).toHaveText('+1 (868) 379-9523');
    const contact = page.locator('#contact');
    for (const [label, email] of [
      ['Personal & Professional', 'rmaharaj@thewriterco.com'],
      ['Business | TheWriterCo', 'sales@thewriterco.com'],
      ['Support', 'support@thewriterco.com']
    ]) {
      await expect(contact.getByText(label, { exact: true })).toBeVisible();
      const link = contact.getByRole('link', { name: email, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', `mailto:${email}`);
    }
  });
}

test('contact links use the inbox for each type of inquiry', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Contact me' })).toHaveAttribute(
    'href',
    'mailto:rmaharaj@thewriterco.com'
  );
  await expect(
    page.locator('#services').getByRole('link', { name: 'Discuss a project' })
  ).toHaveAttribute('href', /^mailto:sales@thewriterco\.com\?subject=/);

  await page.goto('/security-policy/');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'support@thewriterco.com' })
  ).toHaveAttribute('href', 'mailto:support@thewriterco.com');
});

test('mobile menu traps focus, closes with Escape, and navigates to work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole('link', { name: 'Selected work' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/#work$/);
});

test('services remain keyboard operable and repository filters update the gallery', async ({
  page
}) => {
  await page.goto('/');
  const summary = page.locator('summary').filter({ hasText: 'Systems integration' });
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('details').filter({ has: summary })).toHaveAttribute('open', '');
  await expect(
    page.getByText('Data mapping, validation, API integration, and dependable workflows.')
  ).toBeVisible();
  await page.getByRole('button', { name: 'Infrastructure', exact: true }).click();
  await expect(page.locator('.repository-grid > a')).toHaveCount(2);
  await expect(page.locator('.repository-grid')).toContainText('Windows VM');
  await expect(page.locator('.repository-grid')).not.toContainText('News-Go');
  await page.getByRole('button', { name: 'All projects', exact: true }).click();
  await expect(page.locator('.repository-grid > a')).toHaveCount(6);
});

test('initializes the native looping workspace on the portfolio and project page', async ({
  page
}) => {
  await page.route(
    (url) => url.pathname === '/embed',
    (route) => {
      const parentOrigin = new URL(route.request().url()).searchParams.get('parent');
      const html = `<!doctype html>
      <p id="workspace"></p>
      <script>
        const origin = ${JSON.stringify(parentOrigin)};
        const channel = 'axiom.embed';
        const version = 1;
        const requestId = 'portfolio-test';

        addEventListener('message', (event) => {
          const { type, instructions } = event.data;
          if (event.source !== parent || event.origin !== origin || type !== 'initialize') return;

          const data = JSON.parse(instructions);
          document.querySelector('#workspace').textContent = JSON.stringify({
            name: data.workspace.name,
            binding: data.workspace.links[0].binding,
            steps: data.workspace.items[0].derivation.steps.length,
            loop: data.settings.playback.loop,
            autoplay: data.settings.playback.autoplay
          });
          parent.postMessage({ channel, version, requestId, type: 'initialized' }, origin);
        });
        parent.postMessage({ channel, version, requestId, type: 'ready' }, origin);
      </script>`;
      return route.fulfill({ contentType: 'text/html', body: html });
    }
  );

  for (const path of ['/#work', '/projects/axiom/']) {
    await page.goto(path);
    const preview = page.getByTitle('Axiom Math Studio interactive parabola');
    await preview.scrollIntoViewIfNeeded();
    await expect(preview).toHaveAttribute('aria-hidden', 'false');
    await expect(preview.contentFrame().locator('#workspace')).toHaveText(
      JSON.stringify({
        name: 'The flapping parabola',
        binding: true,
        steps: 3,
        loop: true,
        autoplay: 'visible'
      })
    );
  }

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const iframe = page.getByTitle('Axiom Math Studio interactive parabola');
    const bounds = await iframe.evaluate((element) => ({
      width: element.getBoundingClientRect().width,
      frameWidth: element.parentElement?.parentElement?.clientWidth
    }));
    expect(bounds.width).toBeCloseTo(bounds.frameWidth ?? 0, 0);
  }

  const section = page.getByRole('region', { name: 'Explore the interface' });
  await expect(
    section.getByRole('link', { name: 'Open full-size screenshot of Algebra workspace' })
  ).toHaveAttribute('href', '/projects/axiom-workspace.webp');
  await page.getByRole('link', { name: 'Open live app' }).scrollIntoViewIfNeeded();
  const buttons = page.locator('.case-actions');
  await expect(buttons).toHaveCSS('gap', '12px');
});

test('keeps the full-width Axiom screenshot available when the runtime is unavailable', async ({
  page
}) => {
  await page.route(
    (url) => url.pathname === '/embed',
    (route) => route.abort()
  );
  await page.goto('/projects/axiom/');
  const section = page.getByRole('region', { name: 'Explore the interface' });
  const fallback = section.getByRole('img', {
    name: 'Axiom workspace with a quadratic expression linked to its graph'
  });
  await fallback.scrollIntoViewIfNeeded();
  await expect(fallback).toBeVisible();
  await expect(fallback).toHaveCSS('object-position', '50% 50%');
  await expect(page.getByTitle('Axiom Math Studio interactive parabola')).toHaveAttribute(
    'aria-hidden',
    'true'
  );
});

test('screenshot links open full-size images after hydration', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#work');
  const cookieBanner = page.locator('.banner.cookie');
  await cookieBanner.getByRole('button', { name: 'Reject optional' }).click();
  await expect(cookieBanner).toHaveCount(0);

  await page
    .getByRole('link', { name: 'Open full-size screenshot of Custom page browser' })
    .click();
  await expect(page).toHaveURL(/\/projects\/framework-custom-pages\.webp$/);
  await expect(page.locator('img')).toHaveJSProperty('naturalWidth', 1440);

  await page.goto('/projects/go-web-framework/#screenshots');
  await page.getByRole('button', { name: 'Storefront', exact: true }).click();
  await page.getByRole('link', { name: 'Open full-size screenshot of Storefront' }).click();
  await expect(page).toHaveURL(/\/projects\/framework-store\.webp$/);
  await expect(page.locator('img')).toHaveJSProperty('naturalWidth', 1440);
});

test('scrolling the interface steps advances the sticky screenshot', async ({ page }) => {
  await page.goto('/projects/go-web-framework/#screenshots');
  const gallery = page.getByRole('region', { name: 'Explore the interface' });
  const stage = gallery.locator('.stage');
  const builder = gallery.getByRole('button', { name: 'Visual page builder', exact: true });
  const drawer = gallery.getByRole('button', { name: 'Sites drawer', exact: true });
  const stagePositions: number[] = [];

  await expect(stage).toHaveCSS('position', 'sticky');
  for (const step of [builder, drawer]) {
    await step.evaluate((button) => {
      const chapter = button.closest('li')!;
      window.scrollBy({ top: chapter.getBoundingClientRect().top - 215, behavior: 'instant' });
    });
    await expect(step).toHaveAttribute('aria-current', 'step');
    stagePositions.push((await stage.boundingBox())!.y);
  }
  expect(stagePositions[1]).toBeCloseTo(stagePositions[0], 0);
  await expect(
    gallery.getByRole('img', { name: /Sites drawer open over the landing page/ })
  ).toBeVisible();
});

test('mobile interface showcase has previous and next controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/projects/go-web-framework/#screenshots');
  const gallery = page.getByRole('region', { name: 'Explore the interface' });
  const previous = gallery.getByRole('button', { name: 'Previous screenshot' });
  const next = gallery.getByRole('button', { name: 'Next screenshot' });
  await expect(previous).toBeDisabled();
  await expect(gallery.getByRole('heading', { name: 'Landing page' })).toBeVisible();

  await next.click();
  await expect(gallery.getByRole('heading', { name: 'Visual page builder' })).toBeVisible();
  await expect(
    gallery.getByRole('link', { name: 'Open full-size screenshot of Visual page builder' })
  ).toHaveAttribute('href', '/projects/framework-builder.webp');

  await previous.click();
  await expect(gallery.getByRole('heading', { name: 'Landing page' })).toBeVisible();
});

test('framework previews lead to screenshots without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 }
  });
  const page = await context.newPage();

  try {
    await page.goto('/');
    const framework = page.locator('#work article').filter({
      has: page.getByRole('heading', { name: 'Go Web Framework', exact: true })
    });
    const storefrontPreview = framework.getByRole('link', {
      name: 'Open full-size screenshot of Storefront'
    });
    await expect(storefrontPreview).toHaveAttribute('href', '/projects/framework-store.webp');
    await expect(
      framework.getByRole('list', { name: 'Go Web Framework technologies' })
    ).toContainText('PostgreSQL');

    const galleryLink = framework.getByRole('link', { name: 'Explore the interface' });
    const galleryUrl = await galleryLink.getAttribute('href');
    expect(galleryUrl).toBe('/projects/go-web-framework/#screenshots');
    await page.goto(galleryUrl!);

    const gallery = page.getByRole('region', { name: 'Explore the interface' });
    const cover = gallery.getByRole('img', { name: /demo landing page/ });
    await expect
      .poll(() => cover.evaluate((image) => (image as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);

    await gallery.getByText('All screenshots', { exact: true }).click();
    const storefront = gallery.getByRole('link', { name: 'Storefront', exact: true });
    await expect(gallery.getByRole('list').getByRole('link')).toHaveCount(7);

    const imageUrl = await storefront.getAttribute('href');
    expect(imageUrl).toBe('/projects/framework-store.webp');
    const response = await page.request.get(imageUrl!);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/webp');
  } finally {
    await context.close();
  }
});

for (const project of projects) {
  test(`${project.name} has a prerendered case study and working source links`, async ({
    page,
    request
  }) => {
    const response = await request.get(`/projects/${project.slug}/`);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(project.architecture);
    await page.goto(`/projects/${project.slug}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(project.name);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('link', { name: 'View source' })).toHaveAttribute(
      'href',
      `https://github.com/${project.repo}`
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://thewriterco.com/projects/${project.slug}/`
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
  });
}

test('critical content, services, and project pages work without JavaScript', async ({
  browser
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  try {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Rennie');
    await page.locator('summary').filter({ hasText: 'Automation & analytics' }).click();
    await expect(
      page.getByText('Practical tools that make existing processes easier to operate.')
    ).toBeVisible();
    await page.getByRole('link', { name: 'Inside the project' }).first().click();
    await expect(page.getByRole('heading', { name: 'How it fits together' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('programme and application instructions are reachable without JavaScript', async ({
  browser
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  try {
    const response = await page.goto('/light-up-trinidad');
    expect(response?.ok()).toBe(true);
    await expect(page).toHaveURL(/\/light-up-trinidad\/$/);
    await expect(
      page.getByRole('heading', { name: 'Light Up Trinidad 2028', exact: true })
    ).toBeVisible();
    await expect(page.getByRole('list', { name: 'Businesses online' })).toContainText('Slush Up');
    await expect(page.getByRole('link', { name: 'Visit website' })).toHaveAttribute(
      'href',
      'https://slushuptt.com/'
    );

    await page.goto('/light-up-trinidad/#application');
    await page.locator('#application').getByRole('link', { name: 'Apply now' }).click();
    await expect(page).toHaveURL(/\/light-up-trinidad\/apply\/$/);
    await expect(
      page.getByRole('heading', { name: 'Apply for Light Up Trinidad 2028' })
    ).toBeVisible();
    await expect(page.getByText('Enable JavaScript to check intake availability')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('reduced motion skips animation libraries', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForTimeout(1600);
  const resources = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((item) => item.name)
  );
  expect(resources.some((url) => /ScrollTrigger|lenis|motion\/page/.test(url))).toBe(false);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe(
    'auto'
  );
});

test('desktop, mobile menu, and case study pass automated accessibility checks', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations
  ).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open menu' }).click();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations
  ).toEqual([]);
  await page.goto('/projects/aircon/');
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations
  ).toEqual([]);
});

test('social metadata, sitemap, media credits, and missing pages are correct', async ({
  request,
  page
}) => {
  const home = await request.get('/');
  const html = await home.text();
  expect(html).toContain('https://thewriterco.com/og-rennie.jpg');
  expect(html).not.toMatch(/instagram\.com|forms\.google|docs\.google\.com\/forms/i);
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(sitemap.headers()['content-type']).toContain('xml');
  const xml = await sitemap.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const paths = [
    '/',
    '/credits/',
    '/light-up-trinidad/',
    '/light-up-trinidad/apply/',
    ...projects.map(({ slug }) => `/projects/${slug}/`),
    ...policies.map(({ slug }) => `/${slug}/`)
  ];
  const origin = 'https://thewriterco.com';
  expect(urls.sort()).toEqual(paths.map((path) => `${origin}${path}`).sort());
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain(`Sitemap: ${origin}/sitemap.xml`);
  expect((await request.get('/og-rennie.jpg')).status()).toBe(200);
  await page.goto('/credits/');
  await expect(page.getByRole('link', { name: 'OpenStreetMap contributors' })).toHaveAttribute(
    'href',
    'https://www.openstreetmap.org/copyright'
  );
  expect((await request.get('/projects/unknown/')).status()).toBe(404);
});
