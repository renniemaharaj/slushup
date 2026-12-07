import type { ApplicationEnv } from '../functions/application.ts';
import {
  decryptTrackingToken,
  issueTrackingToken,
  trackingUrl
} from '../functions/tracking-token.ts';

type MailEnv = ApplicationEnv & {
  RESEND_API_KEY?: string;
  APPLICATION_MAIL_FROM?: string;
};

type Job = {
  id: number;
  reference: string;
  kind: 'confirmation' | 'recovery';
  attempts: number;
};

type Recipient = {
  email: string;
  tracking_cipher: string | null;
  tracking_hash: string | null;
};

const maxAttempts = 5;

export async function drainApplicationMail(env: MailEnv) {
  const db = env.APPLICATIONS;
  const origin = env.APPLICATION_ORIGIN;
  const from = env.APPLICATION_MAIL_FROM;
  const apiKey = env.RESEND_API_KEY;
  if (!db || !origin || !from || !apiKey || !env.TRACKING_KEY) {
    return;
  }

  await db
    .prepare(
      `UPDATE application_mail SET state = 'failed'
    WHERE state = 'pending' AND attempts >= ? AND due_at <= unixepoch()`
    )
    .bind(maxAttempts)
    .run();

  for (let index = 0; index < 8; index++) {
    // An expired lease makes work recoverable after an interrupted invocation.
    const job = await db
      .prepare(
        `UPDATE application_mail
      SET attempts = attempts + 1, due_at = unixepoch() + 120 WHERE id = (
        SELECT id FROM application_mail WHERE state = 'pending' AND due_at <= unixepoch()
        ORDER BY due_at, id LIMIT 1
      ) RETURNING id, reference, kind, attempts`
      )
      .first<Job>();

    if (!job) {
      break;
    }

    try {
      let recipient = await db
        .prepare(
          `SELECT a.email, a.tracking_cipher, a.tracking_hash
        FROM applications a JOIN application_mail m ON m.reference = a.reference
        WHERE m.id = ? AND m.state = 'pending' AND m.attempts = ? AND a.tracking_revoked = 0`
        )
        .bind(job.id, job.attempts)
        .first<Recipient>();

      if (!recipient) {
        continue;
      }

      if (!recipient.tracking_cipher) {
        const issued = await issueTrackingToken(env.TRACKING_KEY, job.reference);
        await db
          .prepare(
            `UPDATE applications SET tracking_hash = ?, tracking_cipher = ?
          WHERE reference = ? AND tracking_revoked = 0 AND tracking_hash IS NULL AND EXISTS (
            SELECT 1 FROM application_mail WHERE id = ? AND state = 'pending' AND attempts = ?
          )`
          )
          .bind(issued.hash, issued.cipher, job.reference, job.id, job.attempts)
          .run();

        recipient = await db
          .prepare(
            `SELECT email, tracking_cipher, tracking_hash FROM applications
          WHERE reference = ? AND tracking_revoked = 0`
          )
          .bind(job.reference)
          .first<Recipient>();
      }

      if (!recipient?.tracking_cipher) {
        continue;
      }

      const token = await decryptTrackingToken(
        env.TRACKING_KEY,
        job.reference,
        recipient.tracking_cipher
      );
      const active = await db
        .prepare(
          `SELECT 1 FROM applications a JOIN application_mail m
        ON m.reference = a.reference WHERE m.id = ? AND m.state = 'pending' AND m.attempts = ?
          AND a.tracking_revoked = 0 AND a.tracking_hash = ?`
        )
        .bind(job.id, job.attempts, recipient.tracking_hash)
        .first();

      if (!active) {
        continue;
      }

      const subject =
        job.kind === 'confirmation'
          ? 'Light Up Trinidad 2028 application confirmation'
          : 'Your Light Up Trinidad 2028 tracking link';
      const link = trackingUrl(origin, token);
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `light-up-trinidad/${job.reference}/${job.id}`
        },
        body: JSON.stringify({
          from,
          to: [recipient.email],
          subject,
          text: `Application reference: ${job.reference}\n\nTrack your application: ${link}\n\nKeep this link private. Anyone with it can view your application status.`
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000)
      });

      if (!response.ok) {
        throw new Error('Email was not accepted');
      }

      await db
        .prepare(
          `UPDATE application_mail SET state = 'sent'
        WHERE id = ? AND state = 'pending' AND attempts = ?`
        )
        .bind(job.id, job.attempts)
        .run();
    } catch {
      const state = job.attempts >= maxAttempts ? 'failed' : 'pending';
      const delay = 60 * 2 ** job.attempts;
      await db
        .prepare(
          `UPDATE application_mail SET state = ?, due_at = unixepoch() + ?
        WHERE id = ? AND state = 'pending' AND attempts = ?`
        )
        .bind(state, delay, job.id, job.attempts)
        .run();
    }
  }
}

export default {
  scheduled(_event: unknown, env: MailEnv, context: { waitUntil(work: Promise<unknown>): void }) {
    context.waitUntil(drainApplicationMail(env));
  }
};
