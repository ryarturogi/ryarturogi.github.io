import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

/** The last date in an article's front matter: when it was published, or when its notes were last checked. */
function changedOn(url) {
  const slug = url.match(/\/writing\/([^/]+)\/$/)?.[1];
  if (!slug) return undefined;
  const [, matter] = readFileSync(new URL(`./src/content/writing/${slug}.md`, import.meta.url), 'utf8').split('---');
  return matter.match(/\d{4}-\d{2}-\d{2}/g).sort().at(-1);
}

export default defineConfig({
  site: 'https://ryarturogi.github.io',
  integrations: [
    react(),
    sitemap({
      filter: (page) => !page.includes('/cv'),
      i18n: { defaultLocale: 'en', locales: { en: 'en', es: 'es' } },
      serialize: (item) => ({ ...item, lastmod: changedOn(item.url) }),
    }),
  ],
  i18n: { defaultLocale: 'en', locales: ['en', 'es'] },
  redirects: { '/writing': '/#writing', '/work': '/#work', '/projects': '/#projects', '/es/work': '/es/#work', '/es/projects': '/es/#projects' },
  markdown: { shikiConfig: { theme: 'github-dark-high-contrast' } },
  devToolbar: { enabled: false },
  vite: { build: { chunkSizeWarningLimit: 900 } },
});
