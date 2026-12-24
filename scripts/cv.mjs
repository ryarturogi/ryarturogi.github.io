// Prints /cv/en and /cv/es to the PDFs the site links to. Run after `npm run build`.
import { mkdir } from 'node:fs/promises';
import { preview } from 'astro';
import { chromium } from '@playwright/test';

const server = await preview({ root: '.', server: { port: 4392 }, logLevel: 'error' });
const browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome' });
await mkdir('public/cv', { recursive: true });
for (const lang of ['en', 'es']) {
  const page = await browser.newPage();
  await page.goto(`http://localhost:4392/cv/${lang}/`);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: `public/cv/ricardo-guillen-cv-${lang}.pdf`, preferCSSPageSize: true, printBackground: true, tagged: true });
}
await browser.close();
await server.stop();
