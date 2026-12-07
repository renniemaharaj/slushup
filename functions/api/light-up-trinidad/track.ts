import { applicationRoute, json, readPayload } from '../../application.ts';
import { sha256 } from '../../tracking-token.ts';
import {
  trackingTokenPattern,
  type ApplicationProgress
} from '../../../src/lib/application/programme.ts';

export const onRequest = applicationRoute(
  'POST',
  async ({ request, env }) => {
    const input = (await readPayload(request).catch(() => null)) as { token?: unknown } | null;

    if (typeof input?.token !== 'string' || !trackingTokenPattern.test(input.token)) {
      return json({ message: 'This tracking link is unavailable.' }, 404);
    }

    const result = await env
      .APPLICATIONS!.prepare(
        `SELECT a.reference,
      CASE a.status
        WHEN 'Submitted' THEN 'Awaiting assessment'
        WHEN 'Waitlisted' THEN 'Awaiting assessment'
        WHEN 'Approved' THEN CASE WHEN a.consulting = 1 THEN 'In consultation' ELSE 'Accepted' END
        ELSE a.status
      END AS status,
      q.queue, q.position, capacity, occupied, remaining, completed, accepted, awaiting, open, availability,
      (SELECT json_group_array(json_object('status', status, 'at', created_at)) FROM (
        SELECT status, created_at FROM status_history WHERE application_reference = a.reference ORDER BY id
      )) AS history
    FROM applications AS a
    LEFT JOIN programme_queues AS q ON q.reference = a.reference
    CROSS JOIN programme_capacity
    WHERE a.tracking_hash = ? AND a.tracking_revoked = 0`
      )
      .bind(await sha256(input.token))
      .first<
        Omit<ApplicationProgress, 'history' | 'programme'> &
          ApplicationProgress['programme'] & { history: string }
      >();

    if (!result) {
      return json({ message: 'This tracking link is unavailable.' }, 404);
    }

    const { reference, status, queue, position, history, ...programme } = result;
    return json({
      reference,
      status,
      queue,
      position,
      history: JSON.parse(history),
      programme: { ...programme, open: Boolean(programme.open) }
    });
  },
  'intake'
);
