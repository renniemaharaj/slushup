import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pagePath = '/light-up-trinidad/apply/';
const apiPath = '**/api/light-up-trinidad';
const draftKey = 'light-up-trinidad-application-draft';
const reference = 'LUT28-00000000000000000000000000000001';
const privateToken = 'ab'.repeat(32);
const trackingPath = `/light-up-trinidad/track/#${privateToken}`;
const programme = {
  capacity: 1000,
  occupied: 374,
  completed: 42,
  accepted: 108,
  awaiting: 224,
  remaining: 626,
  open: true,
  availability: 'open'
};

test('open form is responsive and shows validation and a receipt', async ({ page, context }) => {
  await context.grantPermissions(['geolocation', 'clipboard-read', 'clipboard-write']);
  await context.setGeolocation({ latitude: 10.2371083, longitude: -61.6158925 });
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')
    })
  );
  await page.setViewportSize({ width: 390, height: 844 });
  let open = true;
  await page.route(`${apiPath}/intake?*`, (route) => {
    expect(new URL(route.request().url()).searchParams.get('ref')).toBe('MAHABIRSINGH');
    return route.fulfill({
      json: {
        open,
        programme: open
          ? programme
          : {
              ...programme,
              occupied: 1000,
              awaiting: 850,
              remaining: 0,
              open: false,
              availability: 'full'
            },
        announcement: '',
        siteKey: 'test',
        selectedReferralId: 6,
        referralSources: [
          { id: 1, name: 'Facebook', allowsDetails: false },
          { id: 6, name: 'Shane Mahabirsingh', allowsDetails: false },
          { id: 7, name: 'Other', allowsDetails: true },
          { id: 8, name: '<script>inert marker</script>', allowsDetails: false }
        ]
      }
    });
  });
  await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        window.turnstile = {
          render(el, options) {
            if (options.theme !== 'light') throw new Error('Expected light theme');
            if (options['response-field'] !== false) throw new Error('Expected callback-only Turnstile');
            const extra = document.createElement('input');
            extra.type = 'hidden';
            extra.name = 'cf-turnstile-response';
            extra.value = 'duplicate-test-token';
            el.append(extra);
            window.expireTestChallenge = options['expired-callback'];
            window.solveTestChallenge = options.callback;
            options.callback('token');
            return 'test';
          },
          reset() { window.solveTestChallenge('token'); },
          remove() {}
        };
      `
    })
  );

  let attempts = 0;
  let requestId: string;
  let finishSubmission: () => void;
  const submissionGate = new Promise<void>((resolve) => (finishSubmission = resolve));
  await page.route(`${apiPath}/applications`, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': 'http://127.0.0.1:4181',
          'access-control-allow-methods': 'POST',
          'access-control-allow-headers': 'Content-Type'
        }
      });
      return;
    }

    const payload = route.request().postDataJSON();
    expect(payload.academicInterest).toBe(attempts > 1);
    expect(payload.website).toBe('');
    expect(payload.social).toBe('');
    expect(payload.referralSourceId).toBe(['7', '1', '', ''][attempts]);
    expect(payload.referralOther).toBe(attempts === 0 ? 'Test community' : undefined);
    expect(payload.acknowledgement).toBe(true);
    expect(payload.latitude).toBe(10.2371083);
    expect(payload.longitude).toBe(-61.6158925);
    expect(payload.shareExact).toBe(false);
    expect(payload.token).toBe('token');
    expect(payload).not.toHaveProperty('cf-turnstile-response');
    if (attempts === 3) {
      requestId = payload.requestId;
    }
    requestId ??= payload.requestId;
    expect(payload.requestId).toBe(requestId);
    attempts++;

    if (attempts === 1) {
      await route.fulfill({
        status: 422,
        json: {
          message: 'Check the highlighted fields and try again.',
          errors: { telephone: 'Enter a valid telephone number including the area code.' }
        }
      });
    } else if (attempts === 2) {
      await route.abort('failed');
    } else if (attempts === 3) {
      open = false;
      await route.fulfill({
        status: 409,
        json: {
          code: 'capacity_full',
          closed: true,
          message:
            'The programme is full. Your application was not submitted. Please try again when a place becomes available.',
          programme: {
            ...programme,
            occupied: 1000,
            awaiting: 850,
            remaining: 0,
            open: false,
            availability: 'full'
          }
        }
      });
    } else {
      await submissionGate;
      await route.fulfill({
        status: 201,
        json: { reference, trackingUrl: `https://thewriterco.com${trackingPath}` }
      });
    }
  });

  const cors = {
    'access-control-allow-origin': 'http://127.0.0.1:4181',
    'access-control-allow-methods': 'POST',
    'access-control-allow-headers': 'Content-Type'
  };
  let accepted = false;
  await page.route(`${apiPath}/track`, (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: cors });
    }
    expect(route.request().postDataJSON()).toEqual({ token: privateToken });
    return route.fulfill({
      headers: cors,
      json: {
        reference,
        programme,
        status: accepted ? 'Accepted' : 'Awaiting assessment',
        position: accepted ? 4 : 24,
        queue: accepted ? 'development' : 'assessment',
        history: [
          { status: 'Submitted', at: '2028-01-26T12:00:00Z' },
          ...(accepted ? [{ status: 'Approved', at: '2028-01-27T12:00:00Z' }] : [])
        ]
      }
    });
  });

  await page.route(`${apiPath}/recover`, (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: cors });
    }
    expect(route.request().postDataJSON()).toEqual({ reference, email: 'jamie@example.com' });
    return route.fulfill({
      status: 202,
      headers: cors,
      json: { message: 'Check your email for the tracking link.' }
    });
  });

  await page.goto(`${pagePath}?ref=%20Mahabirsingh%20`);
  const referral = page.getByLabel(/How did you hear about this initiative/);
  await expect(referral).toHaveValue('6');
  await expect(referral.getByRole('option', { name: '<script>inert marker</script>' })).toHaveCount(
    1
  );
  await expect(referral.locator('script')).toHaveCount(0);
  await expect(page.getByLabel(/Specify the source/)).toHaveCount(0);
  await referral.selectOption('7');
  await page.getByLabel(/Specify the source/).fill('Test community');
  await expect(page.getByText('Applications are open.')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /academic initiative/ })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /I have read/ })).not.toBeChecked();
  expect(
    await page
      .locator('#application')
      .evaluate((element) => element.scrollWidth <= element.clientWidth)
  ).toBe(true);
  expect((await new AxeBuilder({ page }).include('#application').analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByLabel('Applicant name')).toBeFocused();
  expect(attempts).toBe(0);

  await expect(page.getByLabel('Applicant name')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Applicant name')).toHaveAccessibleDescription(
    'Complete this field.'
  );
  await expect(page.getByRole('heading', { name: 'Check the highlighted fields' })).toBeVisible();

  const reviewSection = page.getByRole('group', { name: 'Review and submit' });
  const privacy = reviewSection.locator('#application-privacy summary');
  const terms = reviewSection.locator('#terms-notice summary');
  await privacy.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#application-privacy')).toHaveAttribute('open', '');
  await expect(page.getByText(/processing can take place outside/)).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#application-privacy')).not.toHaveAttribute('open');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('checkbox', { name: /I have read/ })).toBeFocused();
  await terms.click();
  await expect(page.locator('#terms-notice')).toHaveAttribute('open', '');

  await page.getByLabel('Applicant name').fill('Jamie Example');
  await page.getByLabel('Business name').fill('Example Studio');
  await expect(page.getByLabel('Applicant name')).not.toHaveAttribute('aria-invalid');
  await page.getByLabel('Email address').fill('jamie@');
  await page.getByLabel('Telephone number').fill('1');
  await page.getByLabel('Business location (town or community)', { exact: true }).fill('La Brea');
  await page.getByLabel('Business industry').fill('Design');
  await page.getByLabel('Business description').fill('Example studio.');
  await page
    .getByLabel('What should your website help you do?')
    .fill('Showcase work and contact details.');
  await page.getByRole('checkbox', { name: /I have read/ }).check();
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByLabel('Email address')).toBeFocused();
  await expect(page.getByLabel('Email address')).toHaveAccessibleDescription(
    'Enter a valid email address.'
  );
  expect(attempts).toBe(0);
  await page.getByLabel('Email address').fill('jamie@example.com');
  const map = page.getByRole('region', { name: 'Business location map' });
  await expect(map.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  await page.getByRole('button', { name: 'Use my location' }).click();
  const marker = map.getByTitle('Selected business location');
  await expect(marker).toBeVisible();
  await marker.scrollIntoViewIfNeeded();
  const originalLatitude = await page.getByLabel('Latitude', { exact: true }).inputValue();
  const bounds = (await marker.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 15, bounds.y + bounds.height / 2 + 15, {
    steps: 5
  });
  await page.mouse.up();
  await expect(page.getByLabel('Latitude', { exact: true })).not.toHaveValue(originalLatitude);
  await page.getByRole('button', { name: 'Clear location' }).click();
  await expect(map.getByTitle('Selected business location')).toHaveCount(0);
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(map.getByTitle('Selected business location')).toBeVisible();
  const mapBounds = (await map.boundingBox())!;
  const originalLongitude = await page.getByLabel('Longitude', { exact: true }).inputValue();
  await map.click({ position: { x: mapBounds.width / 2 + 15, y: mapBounds.height / 2 } });
  await expect(page.getByLabel('Longitude', { exact: true })).not.toHaveValue(originalLongitude);
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeEnabled();
  await page.evaluate(() => Reflect.get(window, 'expireTestChallenge')());
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByText('Complete the security check before submitting.')).toBeVisible();
  expect(attempts).toBe(0);
  await page.getByRole('button', { name: 'Retry security check' }).click();
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByLabel('Telephone number')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toBeFocused();
  await page.getByLabel('Telephone number').fill('+1 868 555 0100');
  await referral.selectOption('1');
  await expect(page.getByLabel(/Specify the source/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(
    page.getByText('We could not confirm receipt. Please try again from this page.')
  ).toBeVisible();
  await expect(page.getByLabel('Applicant name')).toHaveValue('Jamie Example');
  await expect(page.getByLabel('Telephone number')).toHaveValue('+1 868 555 0100');
  await referral.selectOption('');
  await page.getByRole('checkbox', { name: /academic initiative/ }).check();
  const saveDraft = page.getByRole('checkbox', { name: 'Save draft on this device' });
  await expect(saveDraft).not.toBeChecked();
  expect(await page.evaluate((key) => localStorage.getItem(key), draftKey)).toBeNull();
  await saveDraft.check();
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), draftKey);
  expect(saved.draft).toMatchObject({
    fields: { email: 'jamie@example.com', businessName: 'Example Studio' },
    location: { latitude: 10.2371083, longitude: -61.6158925 },
    academicInterest: true
  });
  expect(saved.draft).not.toHaveProperty('token');
  expect(saved.draft).not.toHaveProperty('requestId');
  expect(saved.draft).not.toHaveProperty('acknowledgement');

  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByRole('heading', { name: 'Programme currently full' })).toBeVisible();
  await expect(page.getByText(/application was not submitted.*try again/i)).toBeVisible();
  await expect(page.getByText('Your draft is saved on this device.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove saved draft' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Programme currently full' })).toBeVisible();

  open = true;
  await page.getByRole('button', { name: 'Check availability' }).click();
  await expect(page.getByLabel('Business name')).toHaveValue('Example Studio');
  await expect(page.getByLabel('Email address')).toHaveValue('jamie@example.com');
  await expect(page.getByRole('checkbox', { name: /I have read/ })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /academic initiative/ })).toBeChecked();
  await expect(page.getByTitle('Selected business location')).toBeVisible();
  await page.getByRole('checkbox', { name: /I have read/ }).check();
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
  await expect.poll(() => attempts).toBe(4);
  await page.locator('form').evaluate((form) => (form as HTMLFormElement).requestSubmit());
  finishSubmission!();
  await expect(page.getByRole('heading', { name: 'Application received' })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/apply/confirmation/#${privateToken}$`));
  await expect(page.getByText(reference)).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), draftKey)).toBeNull();
  await expect(page.getByText('23 applications ahead of yours.')).toBeVisible();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('Tracking link copied.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `http://127.0.0.1:4181${trackingPath}`
  );
  await page.getByRole('link', { name: 'Track application' }).click();
  await expect(page).toHaveURL(new RegExp(`/track/#${privateToken}$`));
  await expect(page.getByRole('heading', { name: 'Application progress' })).toBeVisible();
  await expect(page.getByText('374 / 1,000')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.locator('main').evaluate((element) => element.scrollWidth <= element.clientWidth)
    ).toBe(true);
    expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);
  }
  accepted = true;
  await page.reload();
  await expect(page.getByText('#4', { exact: true })).toBeVisible();
  await expect(page.getByText('3 businesses ahead of yours.')).toBeVisible();

  await page.getByLabel('Email address').fill('jamie@example.com');
  await page.getByRole('button', { name: 'Email my tracking link' }).click();
  await expect(page.getByText('Check your email for the tracking link.')).toBeVisible();
  expect(attempts).toBe(4);
});

test('closed intake keeps programme information available without loading Turnstile', async ({
  page
}) => {
  await page.route(`${apiPath}/intake**`, (route) =>
    route.fulfill({
      json: { open: false, announcement: 'Check again next month.', siteKey: 'test' }
    })
  );
  await page.goto('/light-up-trinidad/?ref=example#application');
  await expect(page).toHaveURL(/\/light-up-trinidad\/apply\/\?ref=example$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Intake temporarily closed' })).toBeVisible();
  await expect(page.getByText('Check again next month.')).toBeVisible();
  await expect(page.locator('#terms-notice summary')).toHaveText('Programme terms');
  await expect(page.getByRole('button', { name: 'Submit application' })).toHaveCount(0);
  expect(await page.locator('script[data-campaign-turnstile]').count()).toBe(0);
  await page.getByRole('link', { name: 'Back to the programme' }).last().click();
  await expect(page).toHaveURL(/\/light-up-trinidad\/$/);
  await expect(
    page.getByRole('heading', { name: 'From consultation to ownership.' })
  ).toBeVisible();
});
