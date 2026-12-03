import {
  applicationRoute,
  json,
  readPayload,
  saveApplication,
  validatePayload,
  verifyTurnstile
} from '../../application.ts';

export const onRequest = applicationRoute('POST', async ({ request, env }) => {
  const contentType = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  const encoding = request.headers.get('Content-Encoding');
  if (contentType !== 'application/json' || (encoding && encoding !== 'identity')) {
    return json({ message: 'Send a JSON application.' }, 415);
  }

  let payload: unknown;
  try {
    payload = await readPayload(request);
  } catch (error) {
    if (error instanceof RangeError) {
      return json(
        { message: 'The application is too large. Shorten your answers and try again.' },
        413
      );
    }
    return json({ message: 'The application could not be read.' }, 400);
  }

  const data = validatePayload(payload);
  if (!data?.requestId) {
    return json({ message: 'Reload the application page and try again.' }, 400);
  }

  if (Object.keys(data.errors).length) {
    return json(
      { message: 'Check the highlighted fields and try again.', errors: data.errors },
      422
    );
  }

  if (!env.APPLICATIONS || !env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY) {
    return json({ message: 'Application submission is temporarily unavailable.' }, 503);
  }

  try {
    if (
      !data.token ||
      !(await verifyTurnstile(
        env.TURNSTILE_SECRET,
        data.token,
        new URL(request.headers.get('Origin')!).hostname
      ))
    ) {
      return json({ message: 'Complete the security check and try again.' }, 422);
    }

    return await saveApplication(env, data);
  } catch {
    return json(
      { message: 'We could not confirm your submission. Please try again shortly.' },
      503
    );
  }
});
