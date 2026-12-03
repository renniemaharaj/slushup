import { normalizeReferralCode } from '../src/lib/application/referrals.mjs';
import { integer, selectDatabase, sqlText } from './application-d1.mjs';

const usage = `Usage: npm run referrals -- [--local|--production] COMMAND
  create NAME [CODE]
  list
  rename ID NAME
  enable ID
  disable ID
  reorder ID POSITION        Lower positions appear first (0-1000000)
  code ID CODE|--clear       Codes are 2-32 ASCII letters, digits, underscores or hyphens
  link ID
  analytics`;
const columns = 'id, name, code, enabled, sort_order, allows_details';

function name(value) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 100 || /[\p{Cc}\p{Cf}]/u.test(trimmed)) {
    throw new Error('Enter a display name of 1 to 100 characters.');
  }

  return sqlText(trimmed);
}

function code(value) {
  const normalized = normalizeReferralCode(value);
  if (!normalized) {
    throw new Error('Use 2 to 32 ASCII letters, digits, underscores or hyphens for the code.');
  }

  return sqlText(normalized);
}

async function run(args) {
  const query = selectDatabase(args);
  const [command, first, second, ...extra] = args;
  if (extra.length) {
    throw new Error(usage);
  }

  if (command === 'list' && first === undefined) {
    const [rows] = await query(`SELECT ${columns} FROM referral_sources ORDER BY sort_order, id`);
    console.table(rows);
    return;
  }

  if (command === 'analytics' && first === undefined) {
    const [rows] = await query(`
      WITH counts AS (
        SELECT referral_source_id, COUNT(*) AS applications
        FROM applications GROUP BY referral_source_id
      ), distribution AS (
        SELECT sources.id, sources.name AS source, sources.enabled,
               COALESCE(counts.applications, 0) AS applications, sources.sort_order
        FROM referral_sources AS sources
        LEFT JOIN counts ON counts.referral_source_id = sources.id
        UNION ALL
        SELECT NULL, 'Unattributed', NULL,
          COALESCE((SELECT applications FROM counts WHERE referral_source_id IS NULL), 0), 1000001
      )
      SELECT id, source, enabled, applications,
        COALESCE(ROUND(100.0 * applications / NULLIF(SUM(applications) OVER (), 0), 2), 0) AS percent
      FROM distribution ORDER BY sort_order, id
    `);
    console.table(rows);
    return;
  }

  if (command === 'create' && first !== undefined) {
    const [rows] = await query(`INSERT INTO referral_sources (name, code)
      VALUES (${name(first)}, ${second === undefined ? 'NULL' : code(second)})
      ON CONFLICT (code) DO NOTHING RETURNING ${columns}`);
    report(rows, 'This code is already assigned.');
    return;
  }

  if (!['link', 'rename', 'enable', 'disable', 'reorder', 'code'].includes(command)) {
    throw new Error(usage);
  }

  const id = integer(first, 1, Number.MAX_SAFE_INTEGER);
  if (command === 'link' && second === undefined) {
    const [[source]] = await query(`SELECT code FROM referral_sources
      WHERE id = ${id} AND enabled = 1 AND code IS NOT NULL`);
    if (!source) {
      throw new Error('An enabled source with a code is required.');
    }

    const link = new URL('https://thewriterco.com/light-up-trinidad/apply/');
    link.searchParams.set('ref', source.code);
    console.log(link.href);
    return;
  }

  let assignment;
  if (['enable', 'disable'].includes(command) && second === undefined) {
    assignment = `enabled = ${Number(command === 'enable')}`;
  } else if (command === 'rename' && second !== undefined) {
    assignment = `name = ${name(second)}`;
  } else if (command === 'reorder' && second !== undefined) {
    assignment = `sort_order = ${integer(second, 0, 1000000)}`;
  } else if (command === 'code' && second !== undefined) {
    assignment = `code = ${second === '--clear' ? 'NULL' : code(second)}`;
  } else {
    throw new Error(usage);
  }

  // The unique constraint also serializes competing assignments of the same code.
  const [rows] = await query(`UPDATE OR IGNORE referral_sources SET ${assignment}
    WHERE id = ${id} RETURNING ${columns}`);
  report(rows, 'Source not found or this code is already assigned.');
}

function report(rows, message) {
  if (!rows.length) {
    throw new Error(message);
  }

  console.table(rows);
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help')) {
  console.log(usage);
} else {
  try {
    await run(args);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
