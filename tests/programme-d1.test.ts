import { readFileSync, readdirSync } from 'node:fs';
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler';
import type { ApplicationEnv } from '../functions/application.ts';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { saveApplication, validatePayload } from '../functions/application.ts';
import { onRequest as track } from '../functions/api/light-up-trinidad/track.ts';
import { onRequest as programme } from '../functions/api/light-up-trinidad/programme.ts';
import { acknowledgementVersion } from '../src/lib/application/fields.ts';

type Database = NonNullable<ApplicationEnv['APPLICATIONS']>;
type TestDatabase = Database & {
  batch(statements: ReturnType<Database['prepare']>[]): Promise<unknown>;
};

it('enforces the last place across concurrent D1 requests', async () => {
  const runtime = await getPlatformProxy<{ APPLICATIONS: TestDatabase }>({
    configPath: fileURLToPath(
      new URL('../deploy/wrangler.application-mail.jsonc', import.meta.url)
    ),
    persist: false,
    remoteBindings: false,
    envFiles: []
  });

  try {
    const db = runtime.env.APPLICATIONS;
    const directory = new URL('../migrations/', import.meta.url);
    for (const file of readdirSync(directory).sort()) {
      const statements = unstable_splitSqlQuery(readFileSync(new URL(file, directory), 'utf8'));
      await db.batch(statements.map((sql) => db.prepare(sql)));
    }

    await db.prepare('UPDATE intake_settings SET capacity = 2, is_open = 1').run();
    const origin = 'http://127.0.0.1:8788';
    const env = {
      APPLICATIONS: db,
      APPLICATION_ORIGIN: origin,
      API_ORIGIN: origin,
      TRACKING_KEY: '41'.repeat(32),
      INTAKE_RATE: { fetch: async () => new Response(null, { status: 204 }) }
    };
    const attempts = Array.from({ length: 16 }, (_, index) => {
      const data = validatePayload({
        applicantName: 'Synthetic Person',
        email: 'fixture@example.com',
        businessName: 'Studio ' + index,
        telephone: '18685550100',
        location: 'La Brea',
        industry: 'Design',
        description: 'Synthetic fixture',
        requirements: 'Product catalog',
        latitude: 10.2371083,
        longitude: -61.6158925,
        requestId: crypto.randomUUID(),
        acknowledgement: true,
        acknowledgementVersion
      });

      expect(data?.errors).toEqual({});
      return data!;
    });
    const responses = await Promise.all(attempts.map((data) => saveApplication(env, data)));
    const deferred = responses.filter(({ status }) => status === 409);
    expect(responses.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(deferred).toHaveLength(15);
    for (const response of deferred) {
      expect(await response.json()).toEqual({
        code: 'capacity_full',
        message: expect.stringMatching(/was not submitted.*try again/i),
        closed: true,
        programme: expect.objectContaining({ open: false, remaining: 0, availability: 'full' })
      });
    }
    expect(
      await db
        .prepare(
          `SELECT
      (SELECT count(*) FROM applications) AS applications,
      (SELECT count(*) FROM status_history) AS history,
      (SELECT count(*) FROM programme_queues) AS queue,
      (SELECT count(*) FROM application_mail) AS mail`
        )
        .first()
    ).toEqual({
      applications: 1,
      history: 1,
      queue: 1,
      mail: 1
    });

    const receipt = await responses.find(({ status }) => status === 201)!.json();
    const tracked = await track({
      request: new Request(origin + '/api/light-up-trinidad/track', {
        method: 'POST',
        headers: { Origin: origin },
        body: JSON.stringify({ token: new URL(receipt.trackingUrl).hash.slice(1) })
      }),
      env
    });
    expect(tracked.status).toBe(200);
    const tracking = await tracked.json();
    expect(tracking.position).toBe(1);
    expect(tracking.programme.availability).toBe('full');

    const published = await programme({
      request: new Request(origin + '/api/light-up-trinidad/programme'),
      env
    });
    expect((await published.json()).programme).toEqual(tracking.programme);

    await db.prepare("UPDATE applications SET status = 'Withdrawn'").run();
    expect(await db.prepare('SELECT open FROM programme_capacity').first()).toEqual({ open: 1 });
    const retry = await saveApplication(
      env,
      attempts[responses.findIndex(({ status }) => status === 409)]
    );
    expect(retry.status).toBe(201);
  } finally {
    await runtime.dispose();
  }
}, 15000);
