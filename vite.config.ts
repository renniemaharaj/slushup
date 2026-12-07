import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Adapter } from '@sveltejs/kit';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';
import { defaultApplicationApiOrigin } from './src/lib/application/fields.ts';
import { axiomOrigin } from './src/lib/content/axiom-origin.ts';
import { profile } from './src/lib/content/profile.ts';

const staticSite = adapter({ pages: 'build', assets: 'build', strict: true, precompress: false });

const siteWithSitemap: Adapter = {
  ...staticSite,
  async adapt(builder) {
    const paths = [...builder.prerendered.pages].sort(([a], [b]) => a.localeCompare(b));
    const urls = [];

    for (const [path, { file }] of paths) {
      const pageFile = builder.getBuildDirectory(`output/prerendered/pages/${file}`);
      const html = await readFile(pageFile, 'utf8');
      const bannerScript = /<script data-initial-banners>([\s\S]*?)<\/script>/.exec(html)?.[1];
      if (bannerScript) {
        // SvelteKit hashes its own bootstrap script. Include the first-paint banner script too.
        const hash = createHash('sha256').update(bannerScript).digest('base64');
        const withBanner = html.replace(
          /(<meta http-equiv="content-security-policy" content="[^"]*?script-src )/i,
          `$1'sha256-${hash}' `
        );
        if (withBanner === html) {
          throw new Error('Prerendered CSP is missing its script-src directive.');
        }

        await writeFile(pageFile, withBanner);
      }

      if (/<meta\s+name="robots"\s+content="[^"]*\bnoindex\b/i.test(html)) {
        continue;
      }

      const url = new URL(path.split('/').map(encodeURIComponent).join('/'), profile.origin);
      urls.push(`  <url><loc>${url.href.replace(/&/g, '&amp;')}</loc></url>`);
    }

    const sitemap = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
      ''
    ].join('\n');

    await writeFile(join(builder.getClientDirectory(), 'sitemap.xml'), sitemap);
    await staticSite.adapt(builder);
  }
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const apiUrl = new URL(env.VITE_APPLICATION_API_ORIGIN || defaultApplicationApiOrigin);
  if (apiUrl.protocol !== 'https:' && apiUrl.protocol !== 'http:') {
    throw new Error('The application API needs an HTTP or HTTPS origin.');
  }

  type KitConfig = NonNullable<Parameters<typeof sveltekit>[0]>;
  type ConnectSources = NonNullable<NonNullable<KitConfig['csp']>['directives']>['connect-src'];
  const apiOrigin = apiUrl.origin as NonNullable<ConnectSources>[number];
  const embedOrigin = axiomOrigin(env.VITE_AXIOM_ORIGIN) as NonNullable<ConnectSources>[number];
  const turnstile = 'https://challenges.cloudflare.com';

  return {
    plugins: [
      sveltekit({
        adapter: siteWithSitemap,
        files: { assets: 'public' },
        paths: { origin: profile.origin },
        csp: {
          directives: {
            'default-src': ['self'],
            'script-src': ['self', turnstile],
            'style-src': ['self', 'unsafe-inline'],
            'frame-src': [turnstile, embedOrigin],
            'connect-src': ['self', apiOrigin, turnstile],
            'img-src': ['self', 'data:', 'https://tile.openstreetmap.org'],
            'object-src': ['none'],
            'base-uri': ['self'],
            'form-action': ['self']
          }
        }
      })
    ],
    build: { assetsInlineLimit: 0 },
    server: { host: '127.0.0.1' }
  };
});
