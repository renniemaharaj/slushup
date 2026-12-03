import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pagePath = '/light-up-trinidad/apply/';
const apiPath = '**/api/light-up-trinidad';

test('open form is responsive and shows validation and a receipt', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(`${apiPath}/intake?*`, (route) => {
    expect(new URL(route.request().url()).searchParams.get('ref')).toBe('MAHABIRSINGH');
    return route.fulfill({
      json: {
        open: true,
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
    expect(payload.referralSourceId).toBe(['7', '1', ''][attempts]);
    expect(payload.referralOther).toBe(attempts === 0 ? 'Test community' : undefined);
    expect(payload.acknowledgement).toBe(true);
    expect(payload.token).toBe('token');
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
    } else {
      await submissionGate;
      await route.fulfill({
        status: 201,
        json: { reference: 'LUT28-00000000000000000000000000000001' }
      });
    }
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
  await page.getByLabel(/Business location/).fill('La Brea');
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
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
  await expect.poll(() => attempts).toBe(3);
  await page.locator('form').evaluate((form) => (form as HTMLFormElement).requestSubmit());
  finishSubmission!();
  await expect(page.getByText('LUT28-00000000000000000000000000000001')).toBeVisible();
  expect(attempts).toBe(3);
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
