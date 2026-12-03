# Light Up Trinidad 2028 intake

The official form is at [thewriterco.com/light-up-trinidad/apply/](https://thewriterco.com/light-up-trinidad/apply/). The SvelteKit build stays prerendered. The existing static-assets Worker, `little-field-5b42`, serves the portfolio on its existing domains. The existing `thewriterco` Pages project serves two API routes at its reserved `light-up-trinidad-intake` branch alias. Its Git-connected production deployment serves a different repository. The API accepts submissions from the portfolio origins with CORS, verifies Turnstile on the server and binds to the private `light-up-trinidad-2028` D1 database. Other Pages hostnames cannot use these endpoints. The application has no public record listing or administrative API. The private rate-limit Worker is reachable through a Cloudflare service binding.

## Configuration and schema

- Edit the existing programme eligibility and deliverables in `src/lib/content/promotion.ts`. Edit the FAQ in `src/routes/light-up-trinidad/+page.svelte` and the application terms and privacy notice in `src/routes/light-up-trinidad/apply/+page.svelte`. Bump `acknowledgementVersion` when the accepted terms or notice change.
- `intake_settings` holds the open flag, optional public announcement, optional lifetime submission ceiling and number of successfully received submissions. It starts closed and has no numeric ceiling. The 1,000-business development goal is independent of the application limit. The ceiling includes deleted submissions. The public availability response can be cached for 30 seconds. The insert checks the current flag and ceiling atomically.
- `applications` stores contact and business details, academic contact preference, terms version, current status, unique reference and UTC timestamps. A unique hash of normalised email and business name prevents repeated entries. A separate random request ID lets a retry from the same form recover its original receipt, with a fresh security check.
- Migration `0002_referral_sources.sql` creates `referral_sources` and seeds Facebook, Instagram, LinkedIn, WhatsApp, Google / Search engine, Shane Mahabirsingh and Other. It adds an indexed, nullable foreign key and optional details to `applications`. It preserves the legacy `referral` text and backfills exact, case-insensitive matches against the initial names. Other legacy text remains available in private views and exports and counts as unattributed. Source IDs remain stable across renames, code changes and disabling.
- `status_history` records the original status and subsequent changes. `administrative_notes` stores administrator text. Deletion cascades to both tables. Cloudflare Free D1 Time Travel can retain historical snapshots for up to seven days. Keep any authorised CSV exports private and dispose of them separately when required.
- The API streams and caps request bodies at 16 KiB, bounds each field and time-limits the Turnstile verification call to five seconds. Invalid submissions and failed challenges avoid database writes. Record access is through authenticated Wrangler. Turnstile tokens and secret credentials are excluded from records, and the API emits generic errors without logging submitted values.

## Deployment

Run from the personal portfolio branch of `renniemaharaj/slushup` when a production release is authorised. Record the current intake state and pause intake during the API and static-site rollout because the submission schema changes. Restore the intended intake state after verifying both deployments.

```sh
npm ci
npm run quality
npx wrangler whoami
npm run applications -- --production intake close
npx wrangler d1 migrations apply APPLICATIONS --remote
npx wrangler deploy --config deploy/wrangler.intake-rate.jsonc
npx wrangler pages deploy --project-name thewriterco --branch light-up-trinidad-intake
npx wrangler deploy --config deploy/wrangler.assets.jsonc
```

For initial setup or secret rotation, create a free Managed Turnstile widget for `thewriterco.com` and `www.thewriterco.com`. Put its public site key in `wrangler.jsonc` under `env.preview.vars`. The Pages encrypted secret is `TURNSTILE_SECRET`. Set it with `npx wrangler pages secret put TURNSTILE_SECRET --project-name thewriterco --env preview` and redeploy. Pages uses one configuration for its preview environment. Keep the reserved alias and binding names in the configuration. Use `deploy/wrangler.assets.jsonc` for subsequent static uploads on the live Worker. The form uses the API alias by default. Set `VITE_APPLICATION_API_ORIGIN` before building if you need a different API origin.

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
npm run applications -- intake limit none
npm run applications -- export /private/path/applications.csv --status Approved
npm run applications -- delete REFERENCE --confirm
```

A blank message clears the announcement. Review the public criteria and confirm the intended opening before running `intake open`. Opening intake permits applications. Review and approvals still happen separately. The example ceiling of 100 is illustrative and the migration applies no ceiling. Exports use restrictive file permissions and exclude internal history and notes. Keep any note files and applicant exports outside the repository.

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

`analytics` counts retained applications by stable source ID, including disabled sources and an unattributed row. All retained applications are in the percentage denominator. Individual percentages are rounded to two decimal places. The intake ceiling still uses the lifetime receipt counter.

## Local testing

`npm test` uses synthetic applicants, an isolated SQLite database for API tests, and temporary Wrangler D1 state for end-to-end CLI tests. `npm run build && npm run test:e2e` exercises the form in Chromium with mocked intake and challenge responses.

To run both Cloudflare components locally, create an ignored `.dev.vars` with `TURNSTILE_SITE_KEY=<local-site-key>` and `TURNSTILE_SECRET=<local-secret>`. Cloudflare documents separate testing values. Set the browser build's `VITE_APPLICATION_API_ORIGIN` to `http://127.0.0.1:8788` and set `APPLICATION_ORIGIN` to the browser's exact origin if it differs from the API. Local CLI commands and Pages both use `.wrangler/state` by default. For isolated runs, use the same temporary directory with Wrangler's `--persist-to` and the CLI's `APPLICATION_D1_LOCAL_DIR`.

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

The endpoint review covered authentication, authorization, CORS, resource limits, database integrity and privacy. All privileged queries require Cloudflare credentials for remote D1. The public API has no session or cookie authentication and returns only intake metadata and an opaque receipt after a successful submission or matching retry. CORS controls browser access. The server independently validates input, checks Siteverify's result, action and hostname, and enforces the intake flag and ceiling in the insert. Cloudflare Siteverify enforces single-use and expiration. D1 queries bind request values, and CLI SQL only incorporates bounded numbers, fixed fragments and hex-encoded text. User text is rendered as text in the browser and treated as potentially unsafe in CSV. No application payload logging was added.

A pattern and file-type scan of reachable Git history, current source and configuration, and the static bundle found no candidate credentials, application exports or database files. Ignore rules cover local Cloudflare state, environment files, databases and common export formats. The scan cannot verify secrets held outside this checkout or credentials in unrecognised formats.

The Pages alias and Cloudflare account permissions are operational controls. After an authorised rollout, verify the preview secret, widget hostname restrictions, the rate-limit service binding and static response headers. Keep deployments to the intake alias limited to trusted code. Pages preview deployments share preview binding configuration. Account-level logs, dashboard policies and live credentials were outside the local review.

## Cloudflare Free limits and usage

| Service               | Applicable free limits                                                                                                                                                                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages                 | 500 builds/month, one concurrent build, 20,000 static files and 25 MiB per asset. Static requests are free and unlimited. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)                                                                                                         |
| Pages Functions       | 100,000 requests/day shared with Workers, 10 ms CPU and 50 subrequests per invocation. [Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)                                                          |
| D1                    | 10 databases per account, 5 million rows read and 100,000 rows written/day, 500 MB per database and 5 GB total storage. Indexed updates can add billable writes. [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
| Turnstile             | 20 widgets per account, 10 hostnames per widget and unlimited challenges. [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/)                                                                                                                                                            |
| Workers Static Assets | Free and unlimited static requests, up to 20,000 files and 25 MiB per file. [Static Assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)                                       |

The private limiter allows 10 submissions and 60 intake reads per minute per client IP at each Cloudflare location. Cloudflare's limiter is approximate and shared IPs share a budget. Distributed requests or preflights can still exhaust the account's Function request quota. D1 daily read and write limits can also make the API temporarily unavailable. [Rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) · [D1 quota enforcement](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)

Intake reads cost one settings row and, while open, a small source listing. Successful submissions add the attribution index update to the existing receipt, history and counter writes. Invalid Turnstile responses use no D1 queries. Duplicate detection uses normalized email and business name, so distinct identities can submit separately. A verified applicant can infer a duplicate for a supplied identity from a conflict response. The API does not return another application's reference without the same random request ID and identity.
