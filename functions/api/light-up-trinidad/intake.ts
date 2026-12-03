import { applicationRoute, getIntake, json } from '../../application.ts';

export const onRequest = applicationRoute('GET', async ({ env }) => {
  const settings = await getIntake(env).catch(() => null);

  if (!settings) {
    return json(
      { message: 'Intake availability could not be checked. Please try again shortly.' },
      503
    );
  }

  return json(
    {
      open: Boolean(settings.open),
      announcement: settings.announcement,
      siteKey: env.TURNSTILE_SITE_KEY
    },
    200,
    'public, max-age=30'
  );
});
