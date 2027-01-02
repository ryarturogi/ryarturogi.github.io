// Photographs the title of each case with its glass, for the picture that appears where its page is shared. Build first. Uses the GPU.
import { preview } from 'astro';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const server = await preview({ root: '.', logLevel: 'error', server: { port: 4393 } });
const base = `http://localhost:${server.port}`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
await Promise.all(['en', 'es'].map(async (lang) => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await page.goto(base + (lang === 'en' ? '/' : '/es/'));
  await page.waitForSelector('html.gl', { timeout: 15_000 });
  await page.addStyleTag({ content: '.dock { display: none } .case { padding-top: 2.5rem !important } .case-text { visibility: hidden } .moonrate .case-slot { min-height: 17rem !important; height: 17rem } .vitalcheck h2 { font-size: 6.6rem } .vitalcheck .case-slot { grid-column: 9 / 13; min-height: 22rem !important; height: 22rem; align-self: start; margin-top: 10rem }' });
  for (const id of await page.locator('.case').evaluateAll((all) => all.map((section) => section.id))) {
    await page.evaluate((slug) => document.getElementById(slug).scrollIntoView({ block: 'start', behavior: 'instant' }), id);
    await page.evaluate((slug) => Promise.all([...document.querySelectorAll(`#${slug} .case-logo img`)].map((image) => image.decode())), id);
    await page.waitForTimeout(1300);
    await sharp(await page.screenshot()).resize(1200, 630).jpeg({ quality: 84, mozjpeg: true }).toFile(`public/share/${id}-${lang}.jpg`);
  }
}));
await browser.close();
await server.stop();
