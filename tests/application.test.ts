import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequest as submit } from '../functions/api/light-up-trinidad/applications.ts';
import { onRequest as intake } from '../functions/api/light-up-trinidad/intake.ts';
import limiter from '../deploy/intake-rate.ts';
import { drainApplicationMail } from '../deploy/application-mail.ts';
import { onRequest as track } from '../functions/api/light-up-trinidad/track.ts';
import { onRequest as recover } from '../functions/api/light-up-trinidad/recover.ts';
import { onRequest as programme } from '../functions/api/light-up-trinidad/programme.ts';
import { type ApplicationEnv } from '../functions/application.ts';
import { acknowledgementVersion, applicationAction } from '../src/lib/application/fields.ts';

const website = 'https://thewriterco.com';
const api = 'https://light-up-trinidad-intake.thewriterco.pages.dev';
const valid = {
  applicantName: "Jamie O'Brien",
  businessName: 'Example Studio',
  email: 'jamie@example.com',
  telephone: '+1 868 555 0100',
  location: 'La Brea',
  latitude: 10.2371083,
  longitude: -61.6158925,
  industry: 'Design',
  description: 'A test studio.',
  website: 'https://example.com',
  requirements: 'A portfolio and contact details.',
  acknowledgement: true,
  acknowledgementVersion,
  token: 'synthetic-token'
};

let db: DatabaseSync;
let env: ApplicationEnv;
let verify: ReturnType<typeof vi.fn>;
let rate: ReturnType<typeof vi.fn<(request: Request) => Promise<Response>>>;

function loadMigration(file: string) {
  return readFileSync(new URL(`../migrations/${file}`, import.meta.url), 'utf8');
}

function readIntake(query = '') {
  return intake({
    request: new Request(`${api}/api/light-up-trinidad/intake${query}`, {
      headers: { 'CF-Connecting-IP': '192.0.2.2' }
    }),
    env
  });
}

function request(body: unknown, origin = website, route = 'applications') {
  return new Request(`${api}/api/light-up-trinidad/${route}`, {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '192.0.2.1'
    },
    body: JSON.stringify(body)
  });
}

function apply(changes: Record<string, unknown> = {}) {
  const payload = { ...valid, requestId: crypto.randomUUID(), ...changes };
  return submit({ request: request(payload), env });
}

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec(loadMigration('0001_intake.sql'));
  db.exec(loadMigration('0002_referral_sources.sql'));
  db.exec(loadMigration('0003_programme_management.sql'));
  rate = vi.fn(async (_request: Request) => new Response(null, { status: 204 }));
  env = {
    APPLICATIONS: {
      prepare(sql) {
        const statement = db.prepare(sql);
        let values: SQLInputValue[] = [];

        const prepared = {
          bind(...parameters: SQLInputValue[]) {
            values = parameters;
            return prepared;
          },
          async first<T>() {
            return (statement.get(...values) as T) ?? null;
          },
          async run() {
            return statement.run(...values);
          },
          async all<T>() {
            return { results: statement.all(...values) as T[] };
          }
        };
        return prepared;
      }
    },
    INTAKE_RATE: { fetch: rate },
    APPLICATION_ORIGIN: website,
    API_ORIGIN: api,
    TRACKING_KEY: '4a'.repeat(32),
    TURNSTILE_SITE_KEY: 'mock-site-key',
    TURNSTILE_SECRET: 'mock-secret'
  };

  verify = vi.fn(async () =>
    Response.json({
      success: true,
      action: applicationAction,
      hostname: 'thewriterco.com'
    })
  );
  vi.stubGlobal('fetch', verify);
});

afterEach(() => {
  vi.unstubAllGlobals();
  db.close();
});

describe('application API', () => {
  it('validates requests before Siteverify and enforces CORS, body size and methods', async () => {
    const invalid = await apply({ email: 'bad', telephone: 'no', acknowledgement: false });
    expect(invalid.status).toBe(422);
    expect(await invalid.json()).toMatchObject({
      errors: {
        email: expect.any(String),
        telephone: expect.any(String),
        acknowledgement: expect.any(String)
      }
    });
    expect((await apply({ description: 'x'.repeat(17_000) })).status).toBe(413);
    expect((await submit({ request: request(valid, 'https://other.example'), env })).status).toBe(
      403
    );
    expect((await submit({ request: new Request(api), env })).status).toBe(403);

    const preflight = await submit({
      request: new Request(api, { method: 'OPTIONS', headers: { Origin: website } }),
      env
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe(website);
    expect(verify).not.toHaveBeenCalled();
  });

  it('never serves records or privileged operations on the submission route', async () => {
    for (const method of ['GET', 'PUT', 'PATCH', 'DELETE']) {
      const response = await submit({
        request: new Request(
          `${api}/api/light-up-trinidad/applications?reference=LUT28-${'1'.repeat(32)}`,
          {
            method,
            headers: { Origin: website, Cookie: 'role=admin', Authorization: 'Bearer untrusted' }
          }
        ),
        env
      });
      expect(response.status).toBe(405);
      expect(await response.json()).toEqual({ message: 'Method not allowed.' });
    }

    expect(rate).not.toHaveBeenCalled();
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects failed, wrong-action and wrong-host Turnstile results', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    for (const result of [
      { success: false },
      { success: true, action: 'another-action', hostname: 'thewriterco.com' },
      { success: true, action: applicationAction, hostname: 'other.example' }
    ]) {
      verify.mockResolvedValueOnce(Response.json(result));
      expect((await apply()).status).toBe(422);
    }
    expect(db.prepare('SELECT COUNT(*) AS count FROM applications').get()).toMatchObject({
      count: 0
    });
  });

  it('rejects Siteverify redirects without following them or writing an application', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    verify.mockResolvedValueOnce(
      new Response(null, {
        status: 307,
        headers: { Location: 'https://unexpected.example/' }
      })
    );

    expect((await apply()).status).toBe(503);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledWith(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      expect.objectContaining({ redirect: 'manual' })
    );
    expect(db.prepare('SELECT COUNT(*) AS count FROM applications').get()).toMatchObject({
      count: 0
    });
  });

  it('creates a receipt and history, retries safely, and rejects a normalised duplicate', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    const requestId = crypto.randomUUID();
    const [first, duplicate] = await Promise.all([
      apply({ requestId }),
      apply({ businessName: ' EXAMPLE   STUDIO ', email: 'JAMIE@example.com' })
    ]);
    expect(first.status).toBe(201);
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toEqual({
      message:
        'An application already exists for this email address and business name together. Use your original reference when contacting us.'
    });
    const { reference, trackingUrl } = await first.json();
    expect(reference).toMatch(/^LUT28-[0-9A-F]{32}$/);
    expect(await (await apply({ requestId })).json()).toEqual({ reference, trackingUrl });
    expect(
      db.prepare('SELECT applicant_name, academic_interest FROM applications').get()
    ).toMatchObject({
      applicant_name: valid.applicantName,
      academic_interest: 0
    });
    expect(db.prepare('SELECT status FROM status_history').all()).toEqual([
      { status: 'Submitted' }
    ]);
  });

  it('enforces closed and capped intake and exposes only public settings', async () => {
    expect((await apply()).status).toBe(409);
    db.exec('UPDATE intake_settings SET is_open = 1, capacity = 2');
    expect((await apply({ academicInterest: true })).status).toBe(201);
    expect((await apply({ businessName: 'Other studio' })).status).toBe(409);
    const response = await readIntake();
    expect(await response.json()).toEqual({
      open: false,
      programme: {
        capacity: 2,
        occupied: 2,
        remaining: 0,
        completed: 1,
        awaiting: 1,
        accepted: 0,
        open: false,
        availability: 'full'
      },
      announcement: '',
      siteKey: 'mock-site-key',
      referralSources: [],
      selectedReferralId: null
    });

    const alias = await intake({ request: new Request('https://unintended.pages.dev'), env });
    expect(alias.status).toBe(404);
  });

  it('records status changes and cascades application deletions', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    expect((await apply()).status).toBe(201);
    db.exec(`
      UPDATE applications SET status = 'Under review';
      INSERT INTO administrative_notes (application_reference, note)
        SELECT reference, 'Synthetic review note' FROM applications;
    `);
    expect(db.prepare('SELECT status FROM status_history ORDER BY id').all()).toEqual([
      { status: 'Submitted' },
      { status: 'Under review' }
    ]);
    db.exec('DELETE FROM applications');
    expect(db.prepare('SELECT * FROM status_history').all()).toEqual([]);
    expect(db.prepare('SELECT * FROM administrative_notes').all()).toEqual([]);
  });

  it('exposes enabled options and resolves codes without publishing code strings', async () => {
    db.exec(
      'UPDATE intake_settings SET is_open = 1; UPDATE referral_sources SET enabled = 0 WHERE id = 1'
    );
    for (const code of ['MAHABIRSINGH', 'mahabirsingh', ' Mahabirsingh\t']) {
      const data = await (await readIntake(`?ref=${encodeURIComponent(code)}`)).json();
      expect(data.selectedReferralId).toBe(6);
      expect(data.referralSources.map((source: { id: number }) => source.id)).toEqual([
        2, 3, 4, 5, 6, 7
      ]);
      expect(data.referralSources[4]).toEqual({
        id: 6,
        name: 'Shane Mahabirsingh',
        allowsDetails: false
      });
    }

    db.exec('UPDATE referral_sources SET enabled = 0 WHERE id = 6');
    for (const ref of ['MAHABIRSINGH', 'unknown', 'with%2Fslash']) {
      expect(await (await readIntake(`?ref=${ref}`)).json()).toMatchObject({
        selectedReferralId: null
      });
    }
  });

  it('enforces stable attribution and database code and foreign key constraints', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    for (const code of ['MAHABIRSINGH', 'mahabirsingh', ' Mahabirsingh ', 'NEW/REF', 'NEW\0REF']) {
      expect(() =>
        db.prepare("INSERT INTO referral_sources (name, code) VALUES ('Test', ?)").run(code)
      ).toThrow();
    }
    expect(
      db.prepare("SELECT id FROM referral_sources WHERE code = 'mahaBirSingh'").get()
    ).toMatchObject({ id: 6 });

    expect((await apply({ referralSourceId: 6 })).status).toBe(201);
    db.exec(
      "UPDATE referral_sources SET name = 'New Name', enabled = 0, code = 'NEW_CODE' WHERE id = 6"
    );
    expect(db.prepare('SELECT referral_source_id FROM applications').get()).toMatchObject({
      referral_source_id: 6
    });
    expect(() => db.exec('DELETE FROM referral_sources WHERE id = 6')).toThrow();

    for (const referralSourceId of [
      '1 OR 1=1',
      '6',
      '9999999999999999',
      '999',
      {},
      '06',
      1.5,
      -1,
      0
    ]) {
      expect((await apply({ referralSourceId, businessName: 'Different applicant' })).status).toBe(
        422
      );
    }
    expect((await apply({ referralSourceId: '2', referralOther: 'Private source' })).status).toBe(
      422
    );
    expect((await apply({ referralOther: 'Private source' })).status).toBe(422);
    expect(
      (
        await apply({
          referralSourceId: '7',
          referralOther: '  A colleague  ',
          businessName: 'Other applicant'
        })
      ).status
    ).toBe(201);
    expect(
      db.prepare('SELECT referral_other FROM applications WHERE referral_source_id = 7').get()
    ).toMatchObject({ referral_other: 'A colleague' });
  });

  it('migrates legacy records, referral answers, queue entries and occupied places', async () => {
    const legacy = new DatabaseSync(':memory:');
    try {
      legacy.exec(loadMigration('0001_intake.sql'));
      const seed = legacy.prepare(`INSERT INTO applications (
        reference, request_id, business_key, applicant_name, business_name, email, telephone,
        location, industry, description, website, social, requirements, referral,
        academic_interest, acknowledgement_version
      ) VALUES (?, ?, ?, '', '', '', '', '', '', '', '', '', '', ?, 0, '')`);
      seed.run('a', 'a', 'a', '  instagram ');
      seed.run('b', 'b', 'b', 'Colleague in Port of Spain');
      legacy.exec(loadMigration('0002_referral_sources.sql'));
      expect(
        legacy
          .prepare('SELECT referral, referral_source_id FROM applications ORDER BY reference')
          .all()
      ).toEqual([
        { referral: '  instagram ', referral_source_id: 2 },
        { referral: 'Colleague in Port of Spain', referral_source_id: null }
      ]);
      expect(legacy.prepare('SELECT received FROM intake_settings').get()).toMatchObject({
        received: 2
      });
      expect(legacy.prepare('SELECT COUNT(*) AS count FROM status_history').get()).toMatchObject({
        count: 2
      });

      seed.run('c', 'c', 'c', '');
      legacy.exec(`
        UPDATE applications SET status = 'Approved', updated_at = '2026-11-30T00:00:00.000Z'
          WHERE reference = 'a';
        UPDATE applications SET status = 'Completed', business_name = 'Slush Up',
          website = 'https://slushuptt.com/' WHERE reference = 'b';
        UPDATE applications SET status = 'Waitlisted' WHERE reference = 'c';
        UPDATE intake_settings SET submission_limit = 2, is_open = 1;
      `);
      legacy.exec(loadMigration('0003_programme_management.sql'));
      expect(legacy.prepare('SELECT * FROM programme_capacity').get()).toMatchObject({
        capacity: 3,
        occupied: 3,
        completed: 1,
        accepted: 1,
        awaiting: 1,
        availability: 'full'
      });
      expect(legacy.prepare('SELECT * FROM programme_queues ORDER BY reference').all()).toEqual([
        { reference: 'a', queue: 'development', position: 1 },
        { reference: 'c', queue: 'assessment', position: 1 }
      ]);
      expect(
        legacy
          .prepare("SELECT accepted_at, referral_source_id FROM applications WHERE reference = 'a'")
          .get()
      ).toEqual({ accepted_at: '2026-11-30T00:00:00.000Z', referral_source_id: 2 });
    } finally {
      legacy.close();
    }
  });

  it('rejects malformed requests and privilege fields without reaching verification', async () => {
    for (const changes of [
      { status: 'Approved' },
      { administrativeNotes: 'unexpected' },
      { academicInterest: 'false' },
      { requestId: 'invalid' },
      { ['__proto__']: { isAdmin: true } }
    ]) {
      expect((await apply(changes)).status).toBe(400);
    }

    const rawRequest = (contentType: string, body: BodyInit) =>
      submit({
        request: new Request(`${api}/api/light-up-trinidad/applications`, {
          method: 'POST',
          headers: {
            Origin: website,
            'Content-Type': contentType,
            'CF-Connecting-IP': '192.0.2.1'
          },
          body
        }),
        env
      });

    expect((await rawRequest('text/plain', '{}')).status).toBe(415);
    expect((await rawRequest('application/json', '{invalid')).status).toBe(400);
    expect((await rawRequest('application/json', new Uint8Array([0xff]))).status).toBe(400);
    expect((await rawRequest('application/json', ' '.repeat(16 * 1024 + 1))).status).toBe(413);
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects missing and reused Turnstile tokens and stops abuse before external or D1 calls', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    expect((await apply({ token: '' })).status).toBe(422);
    expect(verify).not.toHaveBeenCalled();

    const requestId = crypto.randomUUID();
    expect((await apply({ requestId })).status).toBe(201);
    verify.mockResolvedValueOnce(
      Response.json({ success: false, 'error-codes': ['timeout-or-duplicate'] })
    );
    expect((await apply({ requestId })).status).toBe(422);
    expect((await apply({ requestId, token: 'fresh-token' })).status).toBe(200);
    expect((await apply({ requestId, businessName: 'Unrelated applicant' })).status).toBe(409);

    rate.mockResolvedValueOnce(new Response(null, { status: 429 }));
    const limited = await apply();
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('60');
    expect(verify).toHaveBeenCalledTimes(4);

    rate.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect((await readIntake()).status).toBe(429);
    delete env.INTAKE_RATE;
    expect((await apply()).status).toBe(503);
  });

  it('keeps text inert and exposes neither records nor internal errors', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    const applicantName = '<script>test marker</script>';
    const businessName = "O'Brien; SELECT 1";
    const submitted = await apply({ applicantName, businessName });
    expect(Object.keys(await submitted.json())).toEqual(['reference', 'trackingUrl']);
    expect(
      db.prepare('SELECT applicant_name, business_name FROM applications').get()
    ).toMatchObject({ applicant_name: applicantName, business_name: businessName });

    const response = await readIntake();
    const publicData = await response.text();
    expect(publicData).not.toMatch(
      /Jamie|test marker|O'Brien|mock-secret|synthetic-token|password/
    );
    expect(response.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(response.headers.get('Strict-Transport-Security')).toContain('max-age=');
    expect(response.headers.get('Access-Control-Allow-Credentials')).toBeNull();

    env.APPLICATIONS = {
      prepare() {
        throw new Error('private database detail');
      }
    };
    const unavailable = await readIntake();
    expect(unavailable.status).toBe(503);
    expect(await unavailable.text()).not.toContain('private database detail');
  });

  it('keeps rate-limit buckets separate and does not forward attacker headers', async () => {
    const submission = vi.fn(async () => ({ success: true }));
    const reads = vi.fn(async () => ({ success: false }));
    const bindings = { SUBMISSIONS: { limit: submission }, INTAKE_READS: { limit: reads } };
    rate.mockImplementation((request) => limiter.fetch(request, bindings));
    const response = await readIntake();
    expect(response.status).toBe(429);
    expect(reads).toHaveBeenCalledWith({ key: '192.0.2.2' });
    await apply();
    expect(submission).toHaveBeenCalledWith({ key: '192.0.2.1' });
  });
});

function getToken(url: string) {
  return new URL(url).hash.slice(1);
}

function view(url: string) {
  return track({ request: request({ token: getToken(url) }, website, 'track'), env });
}

function recoverLink(reference: string, email = valid.email) {
  return recover({ request: request({ reference, email }, website, 'recover'), env });
}

function readProgramme() {
  return programme({
    request: new Request(`${api}/api/light-up-trinidad/programme`, {
      headers: { Origin: website, 'CF-Connecting-IP': '192.0.2.1' }
    }),
    env
  });
}

describe('programme management', () => {
  it('admits only one concurrent submission for the last place and reopens after a withdrawal', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1, capacity = 2');
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, index) => apply({ businessName: `Studio ${index}` }))
    );
    expect(results.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(results.filter(({ status }) => status === 409)).toHaveLength(7);
    expect(await (await readIntake()).json()).toMatchObject({
      programme: { completed: 1, awaiting: 1, occupied: 2, remaining: 0, availability: 'full' }
    });
    expect(() => db.exec('UPDATE intake_settings SET capacity = 1')).toThrow('occupied places');

    db.exec("UPDATE applications SET status = 'Withdrawn'");
    expect(await (await readIntake()).json()).toMatchObject({
      open: true,
      programme: { remaining: 1, availability: 'open' }
    });
    db.exec('UPDATE intake_settings SET is_open = 0, capacity = 3');
    expect((await apply()).status).toBe(409);
    expect(await (await readIntake()).json()).toMatchObject({
      programme: { open: false, remaining: 2, availability: 'suspended' }
    });
    db.exec('UPDATE intake_settings SET is_open = 1');
    expect((await apply()).status).toBe(201);
    db.exec("UPDATE applications SET status = 'Completed' WHERE status = 'Submitted'");
    expect(() => db.exec("DELETE FROM applications WHERE status = 'Completed'")).toThrow(
      'permanent'
    );
    expect(() =>
      db.exec("UPDATE applications SET status = 'Withdrawn' WHERE status = 'Completed'")
    ).toThrow('permanent');
    expect(await (await readIntake()).json()).toMatchObject({
      programme: { completed: 2, occupied: 2, remaining: 1 }
    });
  });

  it('orders each queue independently, keeps tracking links and audits changes', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    const first = await (await apply()).json();
    const second = await (await apply({ businessName: 'Another studio' })).json();
    const update = (sql: string, reference: string) => db.prepare(sql).run(reference);
    update(
      "UPDATE applications SET created_at = '2024-01-01T00:00:00.000Z' WHERE reference = ?",
      first.reference
    );
    expect(await (await view(first.trackingUrl)).json()).toMatchObject({
      status: 'Awaiting assessment',
      queue: 'assessment',
      position: 1
    });
    expect(await (await view(second.trackingUrl)).json()).toMatchObject({
      queue: 'assessment',
      position: 2
    });
    update(
      'UPDATE applications SET assessment_priority = -1 WHERE reference = ?',
      second.reference
    );
    expect(await (await view(second.trackingUrl)).json()).toMatchObject({ position: 1 });

    update(
      "UPDATE applications SET status = 'Approved', updated_at = '2028-01-02T00:00:00.000Z' WHERE reference = ?",
      first.reference
    );
    update(
      "UPDATE applications SET status = 'Approved', updated_at = '2028-01-03T00:00:00.000Z' WHERE reference = ?",
      second.reference
    );
    expect(await (await view(first.trackingUrl)).json()).toMatchObject({
      status: 'Accepted',
      queue: 'development',
      position: 1
    });
    expect(await (await view(second.trackingUrl)).json()).toMatchObject({
      queue: 'development',
      position: 2
    });
    update('UPDATE applications SET consulting = 1 WHERE reference = ?', first.reference);
    expect(await (await view(first.trackingUrl)).json()).toMatchObject({
      status: 'In consultation',
      history: expect.arrayContaining([expect.objectContaining({ status: 'In consultation' })])
    });
    update(
      "UPDATE applications SET status = 'Completed', consulting = 0 WHERE reference = ?",
      first.reference
    );
    update("UPDATE applications SET status = 'Rejected' WHERE reference = ?", second.reference);
    expect(await (await view(first.trackingUrl)).json()).toMatchObject({
      status: 'Completed',
      queue: null,
      position: null
    });
    expect(await (await view(second.trackingUrl)).json()).toMatchObject({
      status: 'Rejected',
      queue: null,
      position: null
    });
    expect(
      db
        .prepare('SELECT event FROM programme_audit ORDER BY id')
        .all()
        .map((row) => row.event)
    ).toEqual(['intake', 'queue', 'status', 'status', 'status', 'status', 'status']);
  });

  it('keeps recovery private and retries mail with the original link after delivery failures', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    const mailEnv = {
      ...env,
      RESEND_API_KEY: 'mock-mail',
      APPLICATION_MAIL_FROM: 'Test <test@example.com>'
    };
    const send = vi.fn(
      async (_url: string, _init: RequestInit) => new Response(null, { status: 503 })
    );
    const { reference, trackingUrl } = await (await apply()).json();
    const token = getToken(trackingUrl);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    const stored = db.prepare('SELECT tracking_hash, tracking_cipher FROM applications').get();
    expect(stored?.tracking_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(stored)).not.toContain(token);
    expect((await view(trackingUrl)).headers.get('X-Robots-Tag')).toContain('noindex');
    expect(await (await view(trackingUrl)).text()).not.toContain(valid.email);
    expect((await view(trackingUrl + '0')).status).toBe(404);
    rate.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect((await view(trackingUrl)).status).toBe(429);

    vi.stubGlobal('fetch', send);
    expect(send).not.toHaveBeenCalled();
    await drainApplicationMail(mailEnv);
    expect(db.prepare('SELECT attempts, state FROM application_mail').get()).toMatchObject({
      attempts: 1,
      state: 'pending'
    });
    expect((await view(trackingUrl)).status).toBe(200);

    send.mockResolvedValue(new Response(null, { status: 200 }));
    db.exec('UPDATE application_mail SET due_at = 0');
    await Promise.all([drainApplicationMail(mailEnv), drainApplicationMail(mailEnv)]);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][1].headers).toEqual(send.mock.calls[0][1].headers);
    expect(send.mock.calls[1][1].body).toContain(trackingUrl);
    expect(db.prepare('SELECT state FROM application_mail').get()).toMatchObject({ state: 'sent' });

    const mismatch = await recoverLink(reference, 'unknown@example.com');
    const matching = await recoverLink(reference, valid.email.toUpperCase());
    expect(mismatch.status).toBe(202);
    expect(await mismatch.text()).toBe(await matching.text());
    await recoverLink(reference);
    await drainApplicationMail(mailEnv);
    expect(send).toHaveBeenCalledTimes(3);
    expect(JSON.parse(String(send.mock.calls[2][1].body))).toMatchObject({
      to: [valid.email],
      text: expect.stringContaining(trackingUrl)
    });

    db.exec(
      'UPDATE applications SET tracking_hash = NULL, tracking_cipher = NULL, tracking_revoked = 1'
    );
    expect((await view(trackingUrl)).status).toBe(404);
    await recoverLink(reference);
    await drainApplicationMail(mailEnv);
    expect(send).toHaveBeenCalledTimes(3);
    db.exec(
      'UPDATE applications SET tracking_revoked = 0, tracking_revision = tracking_revision + 1'
    );
    await drainApplicationMail(mailEnv);
    expect(send).toHaveBeenCalledTimes(4);
    expect(send.mock.calls[3][1].body).not.toContain(trackingUrl);
    expect((await view(trackingUrl)).status).toBe(404);
  });

  it('validates the pin and publishes only approved completed business locations', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    expect((await apply({ latitude: 10.6, longitude: -61.9 })).status).toBe(422);
    expect((await apply({ latitude: 40, longitude: -61 })).status).toBe(422);
    expect((await apply({ latitude: null })).status).toBe(422);
    expect((await apply()).status).toBe(201);
    expect(db.prepare('SELECT latitude, longitude, share_exact FROM applications').get()).toEqual({
      latitude: valid.latitude,
      longitude: valid.longitude,
      share_exact: 0
    });
    const exact =
      "UPDATE applications SET publication_mode = 'exact', public_id = 'synthetic', public_community = 'La Brea', public_website = 'https://example.com/'";
    expect(() => db.exec(exact)).toThrow('Publication requires deployment');
    expect((await (await readProgramme()).json()).businesses).toEqual([]);

    db.exec("UPDATE applications SET status = 'Approved'");
    expect((await (await readProgramme()).json()).businesses).toEqual([]);
    db.exec("UPDATE applications SET status = 'Completed'");
    expect(() => db.exec(exact)).toThrow('Publication requires deployment');
    db.exec(`UPDATE applications SET publication_mode = 'community', public_id = 'synthetic',
      public_community = 'La Brea', public_website = 'https://example.com/',
      public_latitude = 10.2402, public_longitude = -61.62`);
    const publicView = await (await readProgramme()).json();
    expect(publicView.programme).toMatchObject({ completed: 2, occupied: 2 });
    expect(publicView.businesses).toEqual([
      expect.objectContaining({
        id: 'synthetic',
        village: 'La Brea',
        latitude: 10.2402,
        longitude: -61.62,
        exact: false
      })
    ]);
    expect(JSON.stringify(publicView)).not.toContain(String(valid.latitude));
    expect(JSON.stringify(publicView)).not.toContain(valid.email);
    db.exec('UPDATE applications SET share_exact = 1');
    db.exec(exact);
    expect((await (await readProgramme()).json()).businesses[0]).toMatchObject({
      latitude: valid.latitude,
      longitude: valid.longitude,
      exact: true
    });
    db.exec("UPDATE applications SET publication_mode = 'hidden'");
    expect((await (await readProgramme()).json()).businesses).toEqual([]);
  });
});
