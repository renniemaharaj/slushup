import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { executeLocal, executeRemote, selectDatabase } from '../scripts/application-d1.mjs';

const wrangler = 'node_modules/wrangler/bin/wrangler.js';

it('selects production only when explicitly targeted', () => {
  expect(selectDatabase(['list'])).toBe(executeLocal);
  expect(selectDatabase(['--local', 'list'])).toBe(executeLocal);
  const production = ['--production', 'list'];
  expect(selectDatabase(production)).toBe(executeRemote);
  expect(production).toEqual(['list']);
  expect(selectDatabase(['list', '--production'])).toBe(executeLocal);
});

it('uses Wrangler credentials only for an explicit production query and hides remote errors', async () => {
  vi.stubEnv('CLOUDFLARE_API_TOKEN', 'synthetic-auth-token');
  const request = vi.fn(async () =>
    Response.json(
      { success: false, errors: [{ message: 'private database detail' }] },
      { status: 403 }
    )
  );
  vi.stubGlobal('fetch', request);

  try {
    const query = selectDatabase(['--production', 'list']);
    await expect(query('SELECT 1')).rejects.toThrow('Check permissions and database migrations');
    expect(request).toHaveBeenCalledWith(
      expect.stringMatching(
        /^https:\/\/api\.cloudflare\.com\/client\/v4\/accounts\/.+\/d1\/database\/.+\/query$/
      ),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer synthetic-auth-token' }),
        body: JSON.stringify({ sql: 'SELECT 1' }),
        redirect: 'error'
      })
    );
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});

it('manages sources and reports attribution using an isolated Wrangler D1 database', () => {
  const directory = mkdtempSync(join(tmpdir(), 'slushup-referrals-test-'));
  const env = {
    ...process.env,
    APPLICATION_D1_LOCAL_DIR: directory,
    CLOUDFLARE_API_TOKEN: 'invalid-local-fixture',
    WRANGLER_LOG_PATH: directory,
    WRANGLER_SEND_METRICS: 'false'
  };

  function node(...args: string[]) {
    return spawnSync(process.execPath, args, { encoding: 'utf8', env, timeout: 12_000 });
  }

  function cli(...args: string[]) {
    const result = node('scripts/referral-admin.mjs', ...args);
    expect(result.status, result.stderr).toBe(0);
    return result.stdout;
  }

  try {
    const migrated = node(
      wrangler,
      'd1',
      'migrations',
      'apply',
      'APPLICATIONS',
      '--local',
      '--persist-to',
      directory
    );
    expect(migrated.status, migrated.stderr + migrated.stdout).toBe(0);

    expect(cli('--local', 'list')).toContain('Shane Mahabirsingh');
    expect(cli('create', "Meetup O'Brien", '  loCaL-01  ')).toContain('LOCAL-01');

    const duplicate = node('scripts/referral-admin.mjs', 'create', 'Duplicate', 'local-01');
    expect(duplicate.status).toBe(1);
    expect(duplicate.stderr).toContain('already assigned');
    expect(node('scripts/referral-admin.mjs', 'create', 'Invalid', 'with/slash').status).toBe(1);

    const fixture = join(directory, 'seed.sql');
    writeFileSync(
      fixture,
      `
      INSERT INTO applications (
        reference, request_id, business_key, applicant_name, business_name, email, telephone,
        location, industry, description, website, social, requirements, referral,
        academic_interest, acknowledgement_version, referral_source_id
      ) VALUES
        ('a', 'a', 'a', '＝fixture', '', '', '', '', '', '', '', '', '', '', 0, '', 8),
        ('b', 'b', 'b', '', '', '', '', '', '', '', '', '', '', '', 0, '', 8),
        ('c', 'c', 'c', '', '', '', '', '', '', '', '', '', '', '', 0, '', NULL);
    `
    );
    const seeded = node(
      wrangler,
      'd1',
      'execute',
      'APPLICATIONS',
      '--local',
      '--persist-to',
      directory,
      '--file',
      fixture
    );
    expect(seeded.status, seeded.stderr).toBe(0);

    expect(cli('rename', '8', 'Community Meetup')).toContain('Community Meetup');
    expect(cli('reorder', '8', '0')).toContain('Community Meetup');
    const ordered = cli('list');
    expect(ordered.indexOf('Community Meetup')).toBeLessThan(ordered.indexOf('Facebook'));
    expect(cli('disable', '8')).toMatch(/Community Meetup.*LOCAL-01.*\b0\b/);
    expect(node('scripts/referral-admin.mjs', 'link', '8').status).toBe(1);
    expect(node('scripts/referral-admin.mjs', 'code', '8', 'mahaBirSingh').status).toBe(1);
    expect(cli('code', '8', ' New_Code ')).toContain('NEW_CODE');
    expect(cli('enable', '8')).toContain('Community Meetup');
    expect(cli('link', '8').trim()).toBe(
      'https://thewriterco.com/light-up-trinidad/apply/?ref=NEW_CODE'
    );
    expect(cli('code', '8', '--clear')).toContain('null');
    expect(cli('disable', '8')).toContain('Community Meetup');

    const analytics = cli('analytics');
    expect(analytics).toMatch(/Community Meetup.*0.*2.*66\.67/);
    expect(analytics).toMatch(/Unattributed.*1.*33\.33/);

    const exportFile = join(directory, 'applications.csv');
    const exported = node('scripts/application-admin.mjs', 'export', exportFile);
    expect(exported.status, exported.stderr).toBe(0);
    expect(readFileSync(exportFile, 'utf8')).toContain(`"'＝fixture"`);
    expect(statSync(exportFile).mode & 0o777).toBe(0o600);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 75_000);
