import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://ryarturogi.github.io',
  integrations: [
    react(),
    sitemap({
      filter: (page) => !page.includes('/cv'),
      i18n: { defaultLocale: 'en', locales: { en: 'en', es: 'es' } },
    }),
  ],
  i18n: { defaultLocale: 'en', locales: ['en', 'es'] },
  redirects: { '/writing': '/#writing' },
  markdown: { shikiConfig: { theme: 'github-dark-high-contrast' } },
  devToolbar: { enabled: false },
  vite: { build: { chunkSizeWarningLimit: 900 } },
});
