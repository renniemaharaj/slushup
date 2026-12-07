# Light Up Trinidad 2028 intake

The official form is at [thewriterco.com/light-up-trinidad/apply/](https://thewriterco.com/light-up-trinidad/apply/). The SvelteKit build stays prerendered. The existing static-assets Worker, `little-field-5b42`, serves the portfolio on its existing domains. The existing `thewriterco` Pages project serves the programme and application API routes at its reserved `light-up-trinidad-intake` branch alias. Its Git-connected production deployment serves a different repository. The API accepts submissions from the portfolio origins with CORS, verifies Turnstile on the server and binds to the private `light-up-trinidad-2028` D1 database. Other Pages hostnames cannot use these endpoints. Tracking uses one private bearer link per application. Administration runs through authenticated Wrangler. The private rate-limit Worker is reachable through a Cloudflare service binding.

## Configuration and schema

- Edit the existing programme eligibility and deliverables in `src/lib/content/promotion.ts`. Edit the FAQ in `src/routes/light-up-trinidad/+page.svelte` and the application terms and privacy notice in `src/routes/light-up-trinidad/apply/+page.svelte`. Bump `acknowledgementVersion` when the accepted terms or notice change.
- Migration `0003_programme_management.sql` introduces programme capacity, two queues, public map approval, tracking credentials, an audit trail and a transactional email outbox. Capacity defaults to 1,000. The migration preserves an existing configured limit and increases it only if needed to retain all occupied places. It maps previous waitlisted records to assessment and counts the already published Slush Up business once, including when a matching completed application already exists.
- The intake flag controls manual suspension. The shared `programme_capacity` view derives availability from the hard limit and counts. SQLite checks admissions and status restorations in the write transaction. Rejected and withdrawn records release places. Completed places remain occupied. The old lifetime receipt count remains for historical reporting. A full-capacity attempt returns a retry-later message and creates no record, queue position or email job.
- The assessment queue sorts by priority, submission timestamp and reference. The development queue sorts by priority, acceptance timestamp and reference. Both show position one for the first entry. Priorities default to zero and lower values move forward.
- Application references are unique. Repeating a verified submission with the same random request ID and business identity retrieves the original receipt. The tracking credential stays in the URL fragment and travels to the API in the request body. The database holds a SHA-256 lookup hash and an AES-GCM encrypted copy for resends and recovery. Store `TRACKING_KEY` as a secret in both the Pages API and mail Worker. A matching recovery request sends the active link only to the address already on the application.
- Migration `0002_referral_sources.sql` creates `referral_sources` and seeds Facebook, Instagram, LinkedIn, WhatsApp, Google / Search engine, Shane Mahabirsingh and Other. It adds an indexed, nullable foreign key and optional details to `applications`. It preserves the legacy `referral` text and backfills exact, case-insensitive matches against the initial names. Other legacy text remains available in private views and exports and counts as unattributed. Source IDs remain stable across renames, code changes and disabling.
- `status_history` records the original status and subsequent changes. `administrative_notes` stores administrator text. Deletion cascades to both tables. Cloudflare Free D1 Time Travel can retain historical snapshots for up to seven days. Keep any authorised CSV exports private and dispose of them separately when required.
- The API streams and caps request bodies at 16 KiB, bounds each field and time-limits the Turnstile verification call to five seconds. Invalid submissions and failed challenges avoid database writes. Record access is through authenticated Wrangler. Turnstile tokens and secret credentials are excluded from records, and the API emits generic errors without logging submitted values.

The location validator uses the [geoBoundaries Trinidad and Tobago ADM0 boundary](https://www.geoboundaries.org/api/current/gbOpen/TTO/ADM0/), derived from OpenStreetMap contributors and Wambacher and available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The checked-in JSON rounds the simplified land boundaries to six decimal places. The picker uses OpenStreetMap tiles for the displayed area.

## Deployment

Run from the personal portfolio branch of `renniemaharaj/slushup` when a production release is authorised. Record the current intake state and pause intake during the API and static-site rollout because the submission schema changes. Set the Pages preview secrets before deploying the API. Restore the intended intake state after verifying the API, static site and mail Worker.

```sh
npm ci --legacy-peer-deps
npm run quality
npx wrangler whoami
npx wrangler d1 execute APPLICATIONS --remote --command "UPDATE intake_settings SET is_open = 0 WHERE id = 1"
npx wrangler d1 migrations apply APPLICATIONS --remote
npx wrangler deploy --config deploy/wrangler.intake-rate.jsonc
npx wrangler deploy --config deploy/wrangler.application-mail.jsonc
npx wrangler pages deploy --project-name thewriterco --branch light-up-trinidad-intake
npx wrangler deploy --config deploy/wrangler.assets.jsonc
```

For initial setup or secret rotation, create a free Managed Turnstile widget for `thewriterco.com` and `www.thewriterco.com`. Put its public site key in `wrangler.jsonc` under `env.preview.vars`. The Pages encrypted secret is `TURNSTILE_SECRET`. Set it for Preview in the Pages dashboard before deploying. Pages uses one configuration for its preview environment. Keep the reserved alias and binding names in the configuration. Use `deploy/wrangler.assets.jsonc` for subsequent static uploads on the live Worker. The form uses the API alias by default. Set `VITE_APPLICATION_API_ORIGIN` before building if you need a different API origin. [Cloudflare Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/#secrets)

Generate a 32-byte hex `TRACKING_KEY` with `openssl rand -hex 32` and store it in the Pages dashboard under Preview Variables and Secrets. Store the same key as a Worker secret using `npx wrangler secret put TRACKING_KEY --config deploy/wrangler.application-mail.jsonc`. Store the Resend credentials `RESEND_API_KEY` and `APPLICATION_MAIL_FROM` on the mail Worker using the same command with each secret name. Use a verified sender domain and disable click tracking on it so tracking fragments stay intact. Keep a secure backup of the tracking key. Losing it prevents resends of existing links and requires issuing replacement links to affected applicants.

The scheduled Worker checks the outbox every minute. It claims committed jobs with a lease and retries failures with exponential backoff up to five attempts. Resend receives a stable idempotency key per job. The `mail` command surfaces queued and failed jobs. Check the queue and verify delivery with an authorised test mailbox before reopening intake. [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)

A static-only dashboard upload to the existing Worker can update the portfolio if it includes the built portal. Keep backend changes on Wrangler and the dedicated Pages branch. To pause production submissions while keeping public programme information live, use `npm run applications -- --production intake close`. For a frontend rollback, select a previous version on the existing static Worker. Keep migrations compatible with the active backend.

## Administration

Both CLIs default to local D1. Run commands from the repository root and apply the local migrations first. Put `--production` immediately after `--` to target the live D1 binding explicitly. Production requires an authorised Wrangler login or a scoped Cloudflare API token with the D1 permissions needed for the operation. Keep credentials in Wrangler's auth store or the environment. Cloudflare account, database and Turnstile **site** identifiers in the deployment configuration are public identifiers.

```sh
npx wrangler d1 migrations apply APPLICATIONS --local
npm run applications -- list --status "Under review" --limit 50 --offset 0
npm run applications -- view REFERENCE
npm run applications -- status REFERENCE "Under review"
npm run applications -- note REFERENCE < /path/to/private-note.txt
npm run applications -- intake
npm run applications -- intake open
npm run applications -- intake close
npm run applications -- intake message < /path/to/public-announcement.txt
npm run applications -- intake limit 100
npm run applications -- queue assessment
npm run applications -- queue development
npm run applications -- priority REFERENCE development -10
npm run applications -- status REFERENCE "In consultation"
npm run applications -- publish REFERENCE community 10.24 -61.61 "La Brea Village" https://example.com/
npm run applications -- publish REFERENCE exact "La Brea Village" https://example.com/
npm run applications -- hide REFERENCE
npm run applications -- resend REFERENCE
npm run applications -- tracking REFERENCE revoke
npm run applications -- tracking REFERENCE regenerate
npm run applications -- mail
npm run applications -- audit
npm run applications -- export /private/path/applications.csv --status Approved
npm run applications -- delete REFERENCE --confirm
```

A blank message clears the announcement. Opening intake enables submissions when a place is available. Manual suspension stays in effect until an administrator opens intake. `intake limit` rejects changes below the occupied count. Use `status` to review, approve, consult, develop, complete, reject or withdraw an application. Complete a record after deploying its website. The audit command shows timestamped changes to capacity, intake state, status and priority.

Review the submitted pin and consent in `view`. To publish a community-only location, use an approved community name and the coordinates of its centre or a public landmark, away from the submitted pin. Exact publication requires applicant consent. Both modes require a completed record and an approved website URL. Hide a publication without releasing the completed place. The launch listing for Slush Up remains in `src/lib/content/campaign-progress.ts`.

Revocation invalidates the old link immediately and blocks email recovery. Regeneration queues a replacement link and invalidates the previous one. Resend reuses an active link or issues one for a legacy application. Use `mail` to check delivery attempts. Exports use restrictive file permissions and exclude credentials and internal history. Keep note files and applicant exports outside the repository.

## Referrals

```sh
npm run referrals -- --help
npm run referrals -- list
npm run referrals -- create "Community meetup" "meetup-2028"
npm run referrals -- rename 8 "Community Meetup"
npm run referrals -- reorder 8 15
npm run referrals -- code 8 MEETUP_NEW
npm run referrals -- code 8 --clear
npm run referrals -- disable 8
npm run referrals -- enable 8
npm run referrals -- link 6
npm run referrals -- analytics
npm run referrals -- --production list
```

Use the ID returned by `create` or shown by `list`. Sources appear in ascending position order, then by ID. Names keep their original capitalization. Codes are optional and use 2 to 32 ASCII letters, digits, underscores or hyphens. The CLI and API trim surrounding whitespace and uppercase codes before use. D1 enforces canonical code storage and case-insensitive uniqueness. Disabling a source or clearing its code stops new link resolution. The CLI has no source deletion command and the foreign key protects sources referenced by applications.

`link 6` initially prints `https://thewriterco.com/light-up-trinidad/apply/?ref=MAHABIRSINGH`. The portal lets applicants accept the preselection, change it or clear it. Other accepts optional plain text. The intake API returns each enabled option's ID, name and ability to accept details, plus the selected ID for a matching code when intake is open.

`analytics` counts retained applications by stable source ID, including disabled sources and an unattributed row. All retained applications are in the percentage denominator. Individual percentages are rounded to two decimal places.

Applicants can opt into saving an application draft in their own browser. The portal restores an opted-in draft when intake is open and expires it 30 days after the last save. Applicants can remove saved drafts during a closure. A successful submission clears the local copy. Drafts exclude the security check response and terms acknowledgement.

## Local testing

`npm test` uses synthetic applicants, isolated SQLite and Miniflare D1 databases for API tests, and temporary Wrangler D1 state for CLI tests. `npm run build && npm run test:e2e` exercises the form in Chromium with mocked intake, tracking, email recovery and challenge responses.

To run both Cloudflare components locally, create an ignored `.dev.vars` with `TURNSTILE_SITE_KEY=<local-site-key>`, `TURNSTILE_SECRET=<local-secret>` and `TRACKING_KEY=<local-64-digit-hex-secret>`. Cloudflare documents separate testing values. Set the browser build's `VITE_APPLICATION_API_ORIGIN` to `http://127.0.0.1:8788` and set `APPLICATION_ORIGIN` to the browser's exact origin if it differs from the API. Local CLI commands and Pages both use `.wrangler/state` by default. For isolated runs, use the same temporary directory with Wrangler's `--persist-to` and the CLI's `APPLICATION_D1_LOCAL_DIR`.

```sh
npx wrangler pages dev -c wrangler.jsonc -c deploy/wrangler.intake-rate.jsonc --ip 127.0.0.1 --port 8788
```

## Security review

| Severity      | Verified finding                                                                                                                  | Remediation                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| High advisory | Development tooling pulled in a vulnerable `ws` version under Miniflare and Wrangler. The application API has no WebSocket route. | Updated the lockfile with a fixed `ws` override.                                                                                     |
| Medium        | The application admin CLI selected remote D1 without an explicit production flag, including for write and delete commands.        | Both CLIs default to local and require `--production` for remote D1.                                                                 |
| Medium        | Public API requests had no application rate limiter. A correctly shaped submission could reach Siteverify before any abuse limit. | Added a private Cloudflare rate limiter for intake reads and submission attempts, with generic errors and no D1 rate-counter writes. |
| Low           | The API accepted unknown properties and silently coerced mistyped academic preferences.                                           | Added a strict field allowlist and type checks.                                                                                      |
| Low           | CSV protection missed some Unicode padding and full-width formula prefixes.                                                       | Extended formula neutralization and verified private file mode and exclusive writes.                                                 |
| Low           | API responses lacked explicit CSP, frame protection and HSTS. The frontend lacked a CSP.                                          | Added response headers and a prerendered CSP compatible with the form and Turnstile.                                                 |
| Low advisory  | UI dependencies brought in an affected cookie parser. The application has no cookie-backed session.                               | Overrode both affected copies to a fixed release.                                                                                    |

The public API exposes programme counts, explicitly approved map entries and the minimal progress record associated with a valid tracking credential. Tracking views are excluded from the sitemap and marked `noindex`. Recovery responses for valid input are uniform. The private rate-limit Worker protects intake, submissions, tracking and recovery. Cloudflare credentials are required for privileged remote D1 queries. The Pages alias, Worker secrets, deployment permissions and email-provider settings are operational controls.

## Cloudflare Free limits and usage

| Service               | Applicable free limits                                                                                                                                                                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages                 | 500 builds/month, one concurrent build, 20,000 static files and 25 MiB per asset. Static requests are free and unlimited. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)                                                                                                         |
| Pages Functions       | 100,000 requests/day shared with Workers, 10 ms CPU and 50 subrequests per invocation. [Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)                                                          |
| D1                    | 10 databases per account, 5 million rows read and 100,000 rows written/day, 500 MB per database and 5 GB total storage. Indexed updates can add billable writes. [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
| Turnstile             | 20 widgets per account, 10 hostnames per widget and unlimited challenges. [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/)                                                                                                                                                            |
| Workers Static Assets | Free and unlimited static requests, up to 20,000 files and 25 MiB per file. [Static Assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)                                       |

The private limiter allows 10 submissions and 60 intake reads per minute per client IP at each Cloudflare location. Cloudflare's limiter is approximate and shared IPs share a budget. Distributed requests or preflights can still exhaust the account's Function request quota. D1 daily read and write limits can also make the API temporarily unavailable. [Rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) · [D1 quota enforcement](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)

Capacity reads aggregate application states and tracking computes the relevant queue rank from current records. Submissions add receipt, status history and outbox writes. Keep an eye on D1 read quotas as programme traffic grows. Duplicate detection continues to use normalized email and business name.
