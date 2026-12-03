# Deployment and rollback

The existing portfolio is served from Cloudflare Workers Static Assets. See [Light Up Trinidad intake](APPLICATIONS.md) for the live Wrangler deployment, Pages Functions, D1 and intake administration.

Build this feature branch independently of the client site:

```sh
npm ci
npm run quality
npm run stage
```

Deploy the contents of `build/` to a static host. Enable directory indexes so `/projects/aircon/` serves its prerendered `index.html`. Serve `404.html` with HTTP 404 for unknown routes. Do not configure an SPA fallback returning the homepage for missing pages.

## Custom domain

The source uses `https://thewriterco.com` for canonical URLs, sitemap entries, sharing metadata, and structured data. At the CDN or hosting layer, redirect `www.thewriterco.com` to `https://thewriterco.com` with a permanent redirect that preserves paths and query strings. The supplied `deploy/nginx.conf` is an example origin behind a TLS-terminating proxy. Validate its configuration on the target server and replace the filesystem root as needed. Nginx is not required when using a managed static host.

Point the custom domain at the selected deployment only as a separate hosting operation. The private Sites review URL does not attach or modify the domain, and its source-repository synchronization is separate from the client GitHub repository. Keep the client branch and client-domain production deployment intact.

## Search Console and Bing Webmaster Tools

The production build generates `/sitemap.xml` from the site’s prerendered public pages, including project and policy routes. `/robots.txt` advertises the production sitemap. Keep the hosting configuration set to serve trailing-slash page URLs and return HTTP 404 for missing pages.

For HTML meta tag verification, set `VITE_GOOGLE_SITE_VERIFICATION` and/or `VITE_BING_SITE_VERIFICATION` to the `content` value issued by each service before running the production build. The homepage includes each tag when its value is set. Verification is optional for deployments using DNS verification.

After deployment, verify ownership in Google Search Console and Bing Webmaster Tools, submit `https://thewriterco.com/sitemap.xml`, and review indexing coverage and search performance in each account.

## Caching and headers

Use long-lived immutable caching for `/_app/immutable/`, revalidation for HTML, and moderate caching for the deliberately named public images. Enable compression at the CDN or origin. `public/_headers` supplies standard static-host security headers; equivalent Nginx directives are included. No cross-origin isolation is required.

## Rollback

Keep the previous static deployment or release archive, then redeploy it if necessary. The original client implementation is retained on `main` at `c24ed65`. Roll back the personal site by selecting the previous saved personal-site version, not by changing the client branch. The static portfolio deployment is independent of the intake database. Follow the intake runbook for migrations and intake changes.
