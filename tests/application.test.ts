import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequest as submit } from '../functions/api/light-up-trinidad/applications.ts';
import { onRequest as intake } from '../functions/api/light-up-trinidad/intake.ts';
import limiter from '../deploy/intake-rate.ts';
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

function request(body: unknown, origin = website) {
  return new Request(`${api}/api/light-up-trinidad/applications`, {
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

  it('creates a receipt and history, retries safely, and rejects a normalised duplicate', async () => {
    db.exec('UPDATE intake_settings SET is_open = 1');
    const requestId = crypto.randomUUID();
    const [first, duplicate] = await Promise.all([
      apply({ requestId }),
      apply({ businessName: ' EXAMPLE   STUDIO ', email: 'JAMIE@example.com' })
    ]);
    expect(first.status).toBe(201);
    expect(duplicate.status).toBe(409);
    const { reference } = await first.json();
    expect(reference).toMatch(/^LUT28-[0-9A-F]{32}$/);
    expect(await (await apply({ requestId })).json()).toEqual({ reference });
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
    db.exec('UPDATE intake_settings SET is_open = 1, submission_limit = 1');
    expect((await apply({ academicInterest: true })).status).toBe(201);
    expect((await apply({ businessName: 'Other studio' })).status).toBe(409);
    const response = await readIntake();
    expect(await response.json()).toEqual({
      open: false,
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

  it('preserves unclassified legacy text and maps a known answer during migration', async () => {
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
    expect(Object.keys(await submitted.json())).toEqual(['reference']);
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
