# Rennie Maharaj · TheWriterCo

Personal engineering portfolio and consulting website for [thewriterco.com](https://thewriterco.com), built with SvelteKit 3, Svelte 5, TypeScript, scoped CSS, and the original client application's local Manrope font, rounded navigation, buttons, and GSAP/Lenis motion infrastructure.

## Branches

`feat/rennie-personal-website` starts at the client design overhaul, `c24ed65`. The original client implementation remains on `main`; the personal portfolio changes are isolated to the feature branch. The older React implementation remains in Git history and its existing backup branch. The two older TheWriterCo React editor checkouts were not modified.

## Develop & verify

Use Node 24 LTS (minimum supported Node 22.18) and npm.

```sh
npm ci
npm run dev
npm run check
npm test
npm run format:check
npm run build
npm run test:e2e
```

Playwright starts a fresh production preview at `127.0.0.1:4181`. It uses `/usr/bin/chromium`; override `PLAYWRIGHT_CHROMIUM_PATH` if needed. Avoid starting a separate server on that test port. `build/` contains the independently deployable static site, including all six case-study routes and the credits page. Hosting does not require Node or GitHub credentials.

The Axiom preview uses the hosted workspace runtime by default. To review it against a local build of Axiom, run the portfolio with `VITE_AXIOM_ORIGIN=http://127.0.0.1:4174`. Set the origin when building if you use the static preview server.

## Content

- `src/lib/content/profile.ts`: identity, contact details, navigation.
- `src/lib/content/projects.json`: independently editable case studies and media references.
- `src/lib/content/projects.ts`: typed project schema and additional repositories.
- `src/lib/content/services.ts`: services and engineering capabilities.
- `src/lib/content/promotions.ts`: scheduled promotion banners, dates, links, and dismissal versions.
- `src/lib/content/promotion.ts`: Light Up Trinidad offer and email application.
- `src/lib/content/campaign-progress.ts`: completed business websites and approximate village coordinates. Add a business here to add a light and update the progress count.
- `src/lib/content/github-cache.json`: checked-in public GitHub reference snapshot; imported on the server only.
- `src/lib/components/`: shared presentation, layout, and interaction components.
- `src/routes/projects/[slug]/`: reusable, prerendered project detail pages.
- `public/projects/`: optimized original interface captures, portrait, and retained license notices.
- `docs/RESEARCH.md`: source evidence, media provenance, license and ownership distinctions.

Contact uses mailto and tel links. The phone is +1 (868) 379-9523; email is `rmaharaj@thewriterco.com` for personal and professional correspondence, `sales@thewriterco.com` for business inquiries, and `support@thewriterco.com` for technical support and existing customers. There is no Instagram link, contact-processing endpoint, tracker, or analytics script. The banner stack saves cookie preferences and promotion dismissals in local storage; cookie preferences can be reopened from the footer. Promotion starts are inclusive and ends exclusive, with explicit Trinidad and Tobago offsets.

The campaign map lazy-loads Leaflet and OpenStreetMap tiles when it approaches the viewport. It uses a dark tile treatment with a light for each listed business. Markers represent village centres, not precise business addresses. Counts, business descriptions, and website links remain available without JavaScript or map tiles. Keep the visible OpenStreetMap attribution, use tiles only for interactive viewing, and do not add bulk downloads or tile prefetching. Map data and the La Brea coordinate source are credited on `/credits/`.

Remaining spots are calculated from the same business list. The offer counter animates from the goal to the actual remaining count once it comes into view. Reduced motion and JavaScript-disabled visits show the final count immediately. The progress bar always represents the actual number of spots taken.

## Refresh GitHub references

```sh
npm run sync:github
```

This refreshes public metadata, README text, normalized README image candidates, and project contribution dates. Run `npm run sync:github -- --contributions-only` to update the project order alone. Each project is ranked by the newest default-branch commit, pull request, or issue authored by `renniemaharaj`. The static build uses the checked-in dates in `src/lib/content/project-contributions.json`. No API call occurs on a page view or ordinary build. A failed contribution refresh retains the previous snapshot. Partial README and metadata failures retain the affected repositories' cached content.

`GITHUB_TOKEN` is optional and used only by the local synchronization process; no token is written into the snapshot or sent to the browser. The sync never changes presentation copy or downloads newly discovered media automatically. Review documentation and media rights, then deliberately update `projects.json` and the published assets. Do not treat a code license as blanket permission for third-party imagery.

## Screenshots & performance

```sh
npm run preview -- --port 4181
# In a second terminal:
node scripts/capture.mjs
npm run audit:performance
```

Screenshots and synthetic Lighthouse reports are ignored under `artifacts/`. Local Lighthouse scores are diagnostics, not real-user performance claims. The mobile and reduced-motion experiences skip GSAP and Lenis. All meaningful content and native service disclosure controls remain usable without JavaScript.

## Deployment

See [deployment and rollback](docs/DEPLOYMENT.md), [architecture](docs/ARCHITECTURE.md), and [verification](docs/QA.md). `npm run stage` packages `build/` as `artifacts/thewriterco-staging.tar.gz` with a SHA-256 checksum. The Sites manifest is separate from the custom-domain hosting configuration. Publishing the private review site does not change the existing thewriterco.com DNS or hosting.
