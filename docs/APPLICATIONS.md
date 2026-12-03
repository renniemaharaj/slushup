# Light Up Trinidad 2028 intake

The official form is at [thewriterco.com/light-up-trinidad/apply/](https://thewriterco.com/light-up-trinidad/apply/). The SvelteKit build stays prerendered. The existing static-assets Worker, `little-field-5b42`, serves the portfolio on its existing domains. The existing `thewriterco` Pages project serves two API routes at its reserved `light-up-trinidad-intake` branch alias. Its Git-connected production deployment serves a different repository. The API accepts submissions from the portfolio origins with CORS, verifies Turnstile on the server and binds to the private `light-up-trinidad-2028` D1 database. Other Pages hostnames cannot use these endpoints. The application has no public listing or administrative API.

## Configuration and schema

- Edit the existing programme eligibility and deliverables in `src/lib/content/promotion.ts`. Edit the FAQ in `src/routes/light-up-trinidad/+page.svelte` and the application terms and privacy notice in `src/routes/light-up-trinidad/apply/+page.svelte`. Bump `acknowledgementVersion` when the accepted terms or notice change.
- `intake_settings` holds the open flag, optional public announcement, optional lifetime submission ceiling and number of successfully received submissions. It starts closed and has no numeric ceiling. The 1,000-business development goal is independent of the application limit. The ceiling includes deleted submissions. The public availability response can be cached for 30 seconds. The insert checks the current flag and ceiling atomically.
- `applications` stores contact and business details, academic contact preference, terms version, current status, unique reference and UTC timestamps. A unique hash of normalised email and business name prevents repeated entries. A separate random request ID lets a retry from the same form recover its original receipt, with a fresh security check.
- `status_history` records the original status and subsequent changes. `administrative_notes` stores administrator text. Deletion cascades to both tables. Cloudflare Free D1 Time Travel can retain historical snapshots for up to seven days. Keep any authorised CSV exports private and dispose of them separately when required.
- The API streams and caps request bodies at 16 KiB, bounds each field and time-limits the Turnstile verification call to five seconds. Invalid submissions and failed challenges avoid database writes. Record access is through authenticated Wrangler. Turnstile tokens and secret credentials are excluded from records, and the API emits generic errors without logging submitted values.

## Deployment

Run from the personal portfolio branch of `renniemaharaj/slushup`:

```sh
npm ci
npm run quality
npx wrangler whoami
npx wrangler d1 migrations apply APPLICATIONS --remote
npx wrangler pages deploy --project-name thewriterco --branch light-up-trinidad-intake
npx wrangler deploy --config deploy/wrangler.assets.jsonc
```

For initial setup or secret rotation, create a free Managed Turnstile widget for `thewriterco.com` and `www.thewriterco.com`. Put its public site key in `wrangler.jsonc` under `env.preview.vars`. The Pages encrypted secret is `TURNSTILE_SECRET`. Set it with `npx wrangler pages secret put TURNSTILE_SECRET --project-name thewriterco --env preview` and redeploy. Pages uses one configuration for its preview environment. Keep the reserved alias and binding names in the configuration. Use `deploy/wrangler.assets.jsonc` for subsequent static uploads on the live Worker. The form uses the API alias by default. Set `VITE_APPLICATION_API_ORIGIN` before building if you need a different API origin.

A static-only dashboard upload to the existing Worker can update the portfolio if it includes the built portal. Keep backend changes on Wrangler and the dedicated Pages branch. To pause submissions while keeping public programme information live, use `intake close`. For a frontend rollback, select a previous version on the existing static Worker. Keep migrations compatible with the active backend.

## Administration

Run the commands below from the portfolio checkout with an authorised Cloudflare login. Replace `REFERENCE` with an application reference. Use `--local` immediately after `--` for a local D1 database. Apply the same migrations with `--local` first.

```sh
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

## Cloudflare Free limits and usage

| Service               | Applicable free limits                                                                                                                                                                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages                 | 500 builds/month, one concurrent build, 20,000 static files and 25 MiB per asset. Static requests are free and unlimited. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)                                                                                                         |
| Pages Functions       | 100,000 requests/day shared with Workers, 10 ms CPU and 50 subrequests per invocation. [Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)                                                          |
| D1                    | 10 databases per account, 5 million rows read and 100,000 rows written/day, 500 MB per database and 5 GB total storage. Indexed updates can add billable writes. [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
| Turnstile             | 20 widgets per account, 10 hostnames per widget and unlimited challenges. [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/)                                                                                                                                                            |
| Workers Static Assets | Free and unlimited static requests, up to 20,000 files and 25 MiB per file. [Static Assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)                                       |

For 10,000 campaign visits and 1,000 successful applications, budget about 12,000 Function requests, including up to 1,000 CORS preflight requests. Budget roughly 10,000 availability reads, plus a small number of indexed reads per submission, and about 9,000 D1 writes including indexes, initial status history and the intake counter. Budget under 25 MB for the 1,000 initial records and indexes, including when fields are near their limits. Allow headroom for retries and administrative activity. Invalid Turnstile responses use no D1 queries. Other static pages do not use a Function. Quotas are shared across the account and Cloudflare can reject requests at the free limits. Expected additional recurring infrastructure cost is US$0.
