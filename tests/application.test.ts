import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequest as submit } from '../functions/api/light-up-trinidad/applications.ts';
import { onRequest as intake } from '../functions/api/light-up-trinidad/intake.ts';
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

function request(body: unknown, origin = website) {
  return new Request(`${api}/api/light-up-trinidad/applications`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

function apply(changes: Record<string, unknown> = {}) {
  const payload = { ...valid, requestId: crypto.randomUUID(), ...changes };
  return submit({ request: request(payload), env });
}

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_intake.sql', import.meta.url), 'utf8'));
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
          }
        };
        return prepared;
      }
    },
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
    const response = await intake({ request: new Request(api), env });
    expect(await response.json()).toEqual({
      open: false,
      announcement: '',
      siteKey: 'mock-site-key'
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
});
