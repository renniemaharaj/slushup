import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Adapter } from '@sveltejs/kit';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { profile } from './src/lib/content/profile.ts';

const staticSite = adapter({ pages: 'build', assets: 'build', strict: true, precompress: false });

const siteWithSitemap: Adapter = {
  ...staticSite,
  async adapt(builder) {
    const paths = [...builder.prerendered.pages].sort(([a], [b]) => a.localeCompare(b));
    const urls = [];

    for (const [path, { file }] of paths) {
      const html = await readFile(
        builder.getBuildDirectory(`output/prerendered/pages/${file}`),
        'utf8'
      );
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

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: siteWithSitemap,
      files: { assets: 'public' },
      paths: { origin: profile.origin }
    })
  ],
  build: { assetsInlineLimit: 0 },
  server: { host: '127.0.0.1' }
});
