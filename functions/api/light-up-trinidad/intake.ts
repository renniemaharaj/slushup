import { applicationRoute, getIntake, getReferralOptions, json } from '../../application.ts';

export const onRequest = applicationRoute('GET', async ({ request, env }) => {
  const settings = await getIntake(env).catch(() => null);

  if (!settings) {
    return json(
      { message: 'Intake availability could not be checked. Please try again shortly.' },
      503
    );
  }

  const { announcement, ...capacity } = settings;
  const referral = settings.open
    ? await getReferralOptions(env, new URL(request.url).searchParams.get('ref'))
    : { referralSources: [], selectedReferralId: null };

  return json(
    {
      open: Boolean(settings.open),
      announcement,
      programme: { ...capacity, open: Boolean(capacity.open) },
      siteKey: env.TURNSTILE_SITE_KEY,
      ...referral
    },
    200,
    'no-store'
  );
});
