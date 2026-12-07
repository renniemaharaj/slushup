import { applicationRoute, json, readPayload } from '../../application.ts';
import { applicationReferencePattern } from '../../../src/lib/application/programme.ts';

export const onRequest = applicationRoute('POST', async ({ request, env }) => {
  const input = (await readPayload(request).catch(() => null)) as {
    email?: unknown;
    reference?: unknown;
  } | null;

  const email = typeof input?.email === 'string' ? input.email.trim() : '';
  const reference =
    typeof input?.reference === 'string' ? input.reference.trim().toUpperCase() : '';
  if (
    !applicationReferencePattern.test(reference) ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)
  ) {
    return json({ message: 'Enter the reference and email address from your application.' }, 422);
  }

  // Only the mailbox owner receives the credential. Every valid request gets the same response.
  await env
    .APPLICATIONS!.prepare(
      `INSERT INTO application_mail (reference, kind)
      SELECT a.reference, 'recovery'
      FROM applications AS a
      WHERE a.reference = ? AND lower(a.email) = lower(?) AND a.tracking_revoked = 0
        AND NOT EXISTS (
          SELECT 1 FROM application_mail WHERE reference = a.reference AND kind = 'recovery'
            AND (created_at > unixepoch() - 600 OR state = 'pending')
        )`
    )
    .bind(reference, email)
    .run();

  return json(
    {
      message:
        'If the details match an application with an active link, check your email for the tracking link.'
    },
    202
  );
});
