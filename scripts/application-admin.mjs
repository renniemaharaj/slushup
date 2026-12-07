import { writeFileSync } from 'node:fs';
import { integer, selectDatabase, sqlText } from './application-d1.mjs';
import { isLocalLocation } from '../src/lib/maps/location.ts';

const statuses = [
  'Submitted',
  'Under review',
  'Approved',
  'Rejected',
  'In consultation',
  'In development',
  'Awaiting acceptance',
  'Completed',
  'Withdrawn'
];

const displayStatus =
  "CASE WHEN status = 'Approved' AND consulting = 1 THEN 'In consultation' ELSE status END";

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
  intake limit N          Set the hard programme capacity
  queue assessment|development
  priority REFERENCE assessment|development PRIORITY
  publish REFERENCE community LATITUDE LONGITUDE COMMUNITY WEBSITE
  publish REFERENCE exact COMMUNITY WEBSITE
  hide REFERENCE
  resend REFERENCE
  tracking REFERENCE revoke|regenerate
  mail                    Show queued and failed email jobs
  audit [REFERENCE]
  export PATH.csv [--status STATUS]
  delete REFERENCE --confirm`;

function reference(value) {
  if (!/^LUT28-[0-9A-F]{32}$/.test(value ?? '')) {
    throw new Error('Enter a valid application reference.');
  }

  return sqlText(value);
}

function status(value, allowLegacy = false) {
  if (!statuses.includes(value) && !(allowLegacy && value === 'Waitlisted')) {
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
  const filter = (selected) =>
    selected === undefined
      ? ''
      : selected === 'In consultation'
        ? "WHERE status = 'Approved' AND consulting = 1"
        : `WHERE status = ${status(selected, true)}`;

  if (command === 'list') {
    const flags = options(args.slice(1), ['--status', '--limit', '--offset']);
    const limit = integer(flags['--limit'] ?? '50', 1, 200);
    const offset = integer(flags['--offset'] ?? '0', 0, Number.MAX_SAFE_INTEGER);
    const [rows] =
      await query(`SELECT reference, business_name, ${displayStatus} AS status, created_at FROM applications
      ${filter(flags['--status'])} ORDER BY created_at DESC, reference LIMIT ${limit} OFFSET ${offset}`);
    console.table(rows);
    return;
  }

  if (command === 'view' && first && !second) {
    const ref = reference(first);
    const [applications, history, notes, programme] = await query(`
      ${applicationRows} WHERE applications.reference = ${ref};
      SELECT status, created_at FROM status_history WHERE application_reference = ${ref} ORDER BY id;
      SELECT id, note, created_at FROM administrative_notes WHERE application_reference = ${ref} ORDER BY id;
      SELECT latitude, longitude, share_exact, publication_mode, public_community, public_website,
        public_latitude, public_longitude, tracking_revoked, accepted_at, queue, position,
        ${displayStatus} AS status
      FROM applications LEFT JOIN programme_queues USING (reference) WHERE reference = ${ref};
    `);

    if (!applications.length) {
      throw new Error('Application not found.');
    }
    console.log(
      JSON.stringify(
        { application: { ...applications[0], ...programme[0] }, history, notes },
        null,
        2
      )
    );
    return;
  }

  if (command === 'status' && first && second && !rest.length) {
    const consulting = Number(second === 'In consultation');
    const next = status(consulting ? 'Approved' : second);
    const [rows] =
      await query(`UPDATE applications SET status = ${next}, consulting = ${consulting},
      updated_at = CASE WHEN status <> ${next} OR consulting <> ${consulting}
        THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ELSE updated_at END
      WHERE reference = ${reference(first)} AND (status = ${next} OR status <> 'Completed')
        AND (status NOT IN ('Rejected', 'Withdrawn') OR ${next} IN ('Rejected', 'Withdrawn')
          OR (SELECT remaining FROM programme_capacity) > 0)
      RETURNING reference, ${displayStatus} AS status, updated_at`);
    if (!rows.length) {
      throw new Error('Application missing, completed, or the programme has no remaining places.');
    }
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
    let minimum = '';

    if (['open', 'close'].includes(first) && second === undefined) {
      update = `is_open = ${Number(first === 'open')}`;
    } else if (first === 'message' && second === undefined) {
      update = `announcement = ${await readInput(300, true)}`;
    } else if (first === 'limit') {
      const capacity = integer(second, 1, Number.MAX_SAFE_INTEGER);
      update = `capacity = ${capacity}`;
      minimum = `AND ${capacity} >= (SELECT occupied FROM programme_capacity)`;
    } else if (first !== undefined) {
      throw new Error(usage);
    }

    if (update) {
      const [changed] = await query(`UPDATE intake_settings SET ${update} WHERE id = 1
        ${minimum} RETURNING id`);
      if (!changed.length) {
        throw new Error('Capacity cannot be lower than occupied places.');
      }
    }

    const [rows] = await query('SELECT * FROM programme_capacity');
    report(rows);
    return;
  }

  if (command === 'queue' && ['assessment', 'development'].includes(first) && !second) {
    const [rows] =
      await query(`SELECT position, reference, business_name, ${displayStatus} AS status,
      ${first}_priority AS priority
      FROM programme_queues JOIN applications USING (reference)
      WHERE queue = ${sqlText(first)} ORDER BY position`);
    console.table(rows);
    return;
  }

  if (
    command === 'priority' &&
    first &&
    ['assessment', 'development'].includes(second) &&
    rest.length === 1
  ) {
    const input = rest[0];
    const priority = input.startsWith('-')
      ? -integer(input.slice(1), 0, 1000000)
      : integer(input, 0, 1000000);
    const [rows] = await query(`UPDATE applications SET ${second}_priority = ${priority}
      WHERE reference = ${reference(first)}
      AND EXISTS (SELECT 1 FROM programme_queues WHERE reference = applications.reference
        AND queue = ${sqlText(second)}) RETURNING reference, ${second}_priority AS priority`);
    report(rows);
    return;
  }

  if (command === 'publish' && first && ['exact', 'community'].includes(second)) {
    const exact = second === 'exact';
    if (rest.length !== (exact ? 2 : 4)) {
      throw new Error(usage);
    }

    const [community, rawWebsite] = exact ? rest : rest.slice(2);
    const website = URL.canParse(rawWebsite) ? new URL(rawWebsite) : null;
    if (
      !website ||
      !['http:', 'https:'].includes(website.protocol) ||
      website.username ||
      website.password
    ) {
      throw new Error('Enter the deployed website URL.');
    }
    if (!community.trim() || community.length > 150 || /[\u0000-\u001F]/.test(community)) {
      throw new Error('Enter the approved public community name.');
    }

    const latitude = exact ? null : Number(rest[0]);
    const longitude = exact ? null : Number(rest[1]);
    if (!exact && !isLocalLocation(latitude, longitude)) {
      throw new Error('Choose a public community location in Trinidad and Tobago.');
    }

    const location = exact
      ? 'AND share_exact = 1 AND latitude IS NOT NULL AND longitude IS NOT NULL'
      : `AND (latitude IS NULL OR longitude IS NULL OR abs(latitude - ${latitude}) > 0.00001
        OR abs(longitude - ${longitude}) > 0.00001)`;
    const [rows] = await query(`UPDATE applications SET publication_mode = ${sqlText(second)},
      public_id = coalesce(public_id, lower(hex(randomblob(16)))), public_community = ${sqlText(community.trim())},
      public_latitude = ${latitude ?? 'NULL'}, public_longitude = ${longitude ?? 'NULL'},
      public_website = ${sqlText(website.href)}
      WHERE reference = ${reference(first)} AND status = 'Completed' AND legacy_online = 0
      ${location} RETURNING reference, publication_mode`);
    if (!rows.length) {
      throw new Error(
        'Publication requires a completed record and consent for exact locations, or a separate community point.'
      );
    }
    report(rows);
    return;
  }

  if (command === 'hide' && first && !second) {
    const [rows] = await query(`UPDATE applications SET publication_mode = 'hidden'
      WHERE reference = ${reference(first)} RETURNING reference, publication_mode`);
    report(rows);
    return;
  }

  if (
    command === 'tracking' &&
    first &&
    ['revoke', 'regenerate'].includes(second) &&
    !rest.length
  ) {
    const regenerate = second === 'regenerate';
    const [rows] =
      await query(`UPDATE applications SET tracking_hash = NULL, tracking_cipher = NULL,
      tracking_revoked = ${Number(!regenerate)}, tracking_revision = tracking_revision + ${Number(regenerate)}
      WHERE reference = ${reference(first)} RETURNING reference, tracking_revoked`);
    report(rows);
    return;
  }

  if (command === 'resend' && first && !second) {
    const [rows] = await query(`INSERT INTO application_mail (reference, kind)
      SELECT reference, 'confirmation' FROM applications WHERE reference = ${reference(first)}
      AND tracking_revoked = 0 AND NOT EXISTS (
        SELECT 1 FROM application_mail WHERE reference = applications.reference
          AND kind = 'confirmation' AND state = 'pending'
      ) RETURNING reference, state`);
    if (!rows.length) {
      throw new Error('Application missing, link revoked, or confirmation already queued.');
    }
    report(rows);
    return;
  }

  if (command === 'mail' && !first) {
    const [rows] =
      await query(`SELECT id, reference, kind, state, attempts, datetime(due_at, 'unixepoch') AS due_utc
      FROM application_mail WHERE state IN ('pending', 'failed') ORDER BY id DESC LIMIT 100`);
    console.table(rows);
    return;
  }

  if (command === 'audit' && !second) {
    const [rows] =
      await query(`SELECT * FROM programme_audit ${first ? `WHERE reference = ${reference(first)}` : ''}
      ORDER BY id DESC LIMIT 100`);
    console.table(rows);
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
