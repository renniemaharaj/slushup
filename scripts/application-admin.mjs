import { writeFileSync } from 'node:fs';
import { integer, selectDatabase, sqlText } from './application-d1.mjs';

const statuses = [
  'Submitted',
  'Under review',
  'Approved',
  'Rejected',
  'Waitlisted',
  'In development',
  'Awaiting acceptance',
  'Completed',
  'Withdrawn'
];

const columns = [
  'reference',
  'status',
  'created_at',
  'updated_at',
  'applicant_name',
  'business_name',
  'email',
  'telephone',
  'location',
  'industry',
  'description',
  'website',
  'social',
  'requirements',
  'referral',
  'referral_source_id',
  'referral_source_name',
  'referral_other',
  'academic_interest',
  'acknowledgement_version'
];

const applicationColumns = columns
  .map((key) =>
    key === 'referral_source_name' ? 'sources.name AS referral_source_name' : `applications.${key}`
  )
  .join(', ');
const applicationRows = `SELECT ${applicationColumns} FROM applications
  LEFT JOIN referral_sources AS sources ON sources.id = applications.referral_source_id`;

const usage = `Usage: npm run applications -- [--local|--production] COMMAND
  list [--status STATUS] [--limit N] [--offset N]
  view REFERENCE
  status REFERENCE STATUS
  note REFERENCE           Reads note text from stdin
  intake
  intake open|close
  intake message          Reads announcement from stdin (empty clears)
  intake limit N|none     Lifetime count of accepted submissions, including deleted records
  export PATH.csv [--status STATUS]
  delete REFERENCE --confirm`;

function reference(value) {
  if (!/^LUT28-[0-9A-F]{32}$/.test(value ?? '')) {
    throw new Error('Enter a valid application reference.');
  }

  return sqlText(value);
}

function status(value) {
  if (!statuses.includes(value)) {
    throw new Error(`Use one of these statuses: ${statuses.join(', ')}.`);
  }

  return sqlText(value);
}

function options(args, allowed) {
  const values = {};

  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    const value = args[index + 1];
    if (!allowed.includes(key) || key in values || value === undefined) {
      throw new Error(usage);
    }

    values[key] = value;
  }

  return values;
}

async function readInput(max, allowEmpty = false) {
  if (process.stdin.isTTY) {
    throw new Error('Pipe text from a private file or stdin.');
  }

  process.stdin.setEncoding('utf8');
  let value = '';

  for await (const chunk of process.stdin) {
    value += chunk;
    if (value.length > max + 2) {
      throw new Error(`Enter at most ${max} characters.`);
    }
  }

  value = value.trim();
  if (value.includes('\0') || value.length > max || (!value && !allowEmpty)) {
    throw new Error('Enter valid plain text.');
  }

  return sqlText(value);
}

function csvCell(value) {
  let cell = String(value ?? '');

  // Prefix spreadsheet formulas, including those hidden behind whitespace.
  if (/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(cell) || /^[\t\r\n]/.test(cell)) {
    cell = `'${cell}`;
  }

  return `"${cell.replaceAll('"', '""')}"`;
}

async function run() {
  const args = process.argv.slice(2);
  const query = selectDatabase(args);
  const [command, first, second, ...rest] = args;
  const filter = (selected) => (selected === undefined ? '' : `WHERE status = ${status(selected)}`);

  if (command === 'list') {
    const flags = options(args.slice(1), ['--status', '--limit', '--offset']);
    const limit = integer(flags['--limit'] ?? '50', 1, 200);
    const offset = integer(flags['--offset'] ?? '0', 0, Number.MAX_SAFE_INTEGER);
    const [rows] =
      await query(`SELECT reference, business_name, status, created_at FROM applications
      ${filter(flags['--status'])} ORDER BY created_at DESC, reference LIMIT ${limit} OFFSET ${offset}`);
    console.table(rows);
    return;
  }

  if (command === 'view' && first && !second) {
    const ref = reference(first);
    const [applications, history, notes] = await query(`
      ${applicationRows} WHERE applications.reference = ${ref};
      SELECT status, created_at FROM status_history WHERE application_reference = ${ref} ORDER BY id;
      SELECT id, note, created_at FROM administrative_notes WHERE application_reference = ${ref} ORDER BY id;
    `);

    if (!applications.length) {
      throw new Error('Application not found.');
    }
    console.log(JSON.stringify({ application: applications[0], history, notes }, null, 2));
    return;
  }

  if (command === 'status' && first && second && !rest.length) {
    const [rows] = await query(`UPDATE applications SET status = ${status(second)},
      updated_at = CASE WHEN status <> ${status(second)} THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ELSE updated_at END
      WHERE reference = ${reference(first)} RETURNING reference, status, updated_at`);
    report(rows);
    return;
  }

  if (command === 'note' && first && !second) {
    const ref = reference(first);
    const note = await readInput(2000);
    const [rows] = await query(`INSERT INTO administrative_notes (application_reference, note)
      SELECT reference, ${note} FROM applications WHERE reference = ${ref}
      RETURNING id, created_at`);
    report(rows);
    return;
  }

  if (command === 'intake' && !rest.length) {
    let update = '';

    if (['open', 'close'].includes(first) && second === undefined) {
      update = `is_open = ${Number(first === 'open')}`;
    } else if (first === 'message' && second === undefined) {
      update = `announcement = ${await readInput(300, true)}`;
    } else if (first === 'limit') {
      update = `submission_limit = ${second === 'none' ? 'NULL' : integer(second, 1, Number.MAX_SAFE_INTEGER)}`;
    } else if (first !== undefined) {
      throw new Error(usage);
    }

    const select =
      'is_open, is_open AND (submission_limit IS NULL OR received < submission_limit) AS accepting, announcement, submission_limit, received';
    const [rows] = await query(
      update
        ? `UPDATE intake_settings SET ${update} WHERE id = 1 RETURNING ${select}`
        : `SELECT ${select} FROM intake_settings WHERE id = 1`
    );
    report(rows);
    return;
  }

  if (command === 'export' && first?.endsWith('.csv')) {
    const flags = options(args.slice(2), ['--status']);
    const [rows] = await query(`${applicationRows}
      ${filter(flags['--status'])} ORDER BY created_at DESC, reference`);
    const csv = [
      columns.join(','),
      ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(','))
    ];
    writeFileSync(first, csv.join('\r\n') + '\r\n', { flag: 'wx', mode: 0o600 });
    console.log(`Exported ${rows.length} applications.`);
    return;
  }

  if (command === 'delete' && first && second === '--confirm' && !rest.length) {
    const [rows] = await query(
      `DELETE FROM applications WHERE reference = ${reference(first)} RETURNING reference`
    );
    report(rows);
    return;
  }

  throw new Error(usage);
}

function report(rows) {
  if (!rows.length) {
    throw new Error('Record not found.');
  }
  console.table(rows);
}

try {
  await run();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
