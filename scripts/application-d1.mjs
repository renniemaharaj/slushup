import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** @param {string[]} args */
export function selectDatabase(args) {
  if (args[0] === '--production') {
    args.shift();
    return executeRemote;
  }
  if (args[0] === '--local') {
    args.shift();
  }

  return executeLocal;
}

/** @param {string} output */
function parseResult(output) {
  try {
    return JSON.parse(output);
  } catch {
    throw new Error('Unexpected response from Cloudflare tooling.');
  }
}

/** @param {string} value */
export function sqlText(value) {
  return `CAST(X'${Buffer.from(value).toString('hex')}' AS TEXT)`;
}

/** @param {string | undefined} value @param {number} min @param {number} max */
export function integer(value, min, max) {
  const number = Number(value);
  if (!/^\d+$/.test(value ?? '') || !Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(`Enter a whole number from ${min} to ${max}.`);
  }

  return number;
}

/** @param {string} query */
export function executeLocal(query) {
  const directory = mkdtempSync(join(tmpdir(), 'light-up-admin-'));
  const file = join(directory, 'query.sql');

  try {
    writeFileSync(file, query, { mode: 0o600 });
    const result = spawnSync(
      process.execPath,
      [
        'node_modules/wrangler/bin/wrangler.js',
        'd1',
        'execute',
        'APPLICATIONS',
        '--local',
        ...(process.env.APPLICATION_D1_LOCAL_DIR
          ? ['--persist-to', process.env.APPLICATION_D1_LOCAL_DIR]
          : []),
        '--json',
        '--file',
        file
      ],
      {
        encoding: 'utf8',
        timeout: 30000,
        maxBuffer: 64 * 1024 * 1024,
        env: {
          ...process.env,
          WRANGLER_LOG_LEVEL: 'none',
          WRANGLER_SEND_METRICS: 'false',
          WRANGLER_LOG_PATH: directory
        }
      }
    );

    if (result.error || result.status !== 0) {
      throw new Error(
        'Wrangler could not run the query. Check authentication and database migrations.'
      );
    }

    const statements = parseResult(result.stdout);
    if (!Array.isArray(statements) || statements.some((statement) => !statement.success)) {
      throw new Error('The database rejected the operation.');
    }

    return statements.map((statement) => statement.results);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** @param {string} sql */
export async function executeRemote(sql) {
  const auth = spawnSync(
    process.execPath,
    ['node_modules/wrangler/bin/wrangler.js', 'auth', 'token', '--json'],
    {
      encoding: 'utf8',
      timeout: 30000,
      env: { ...process.env, WRANGLER_LOG_LEVEL: 'none', WRANGLER_SEND_METRICS: 'false' }
    }
  );
  if (auth.error || auth.status !== 0) {
    throw new Error('Wrangler authentication failed. Run npx wrangler whoami.');
  }

  const credentials = parseResult(auth.stdout);
  const token = credentials?.token;
  if (typeof token !== 'string' || !token) {
    throw new Error('Wrangler authentication failed. Run npx wrangler whoami.');
  }
  /** @type {{ d1_databases: { binding: string, database_id: string }[] }} */
  const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  const database = config.d1_databases.find((binding) => binding.binding === 'APPLICATIONS');
  const account = process.env.CLOUDFLARE_ACCOUNT_ID ?? 'eda57ebbc64f78ba29c58c2888f22ea0';
  if (
    !database ||
    !/^[a-f0-9]{32}$/i.test(account) ||
    !/^[a-f0-9-]{36}$/i.test(database.database_id)
  ) {
    throw new Error('Cloudflare D1 target configuration is invalid.');
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database.database_id}/query`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql }),
    redirect: 'error',
    signal: AbortSignal.timeout(30000)
  });
  /** @type {{ success: boolean, result: { success: boolean, results: Record<string, unknown>[] }[] }} */
  const body = parseResult(await response.text());

  if (
    !response.ok ||
    !body?.success ||
    !Array.isArray(body.result) ||
    body.result.some((statement) => !statement.success)
  ) {
    throw new Error('Cloudflare D1 rejected the query. Check permissions and database migrations.');
  }

  return body.result.map((statement) => statement.results);
}
