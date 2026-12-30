// Photographs the glass letters of the last section for the top of the CV. Run after `npm run build`, on a computer with a GPU.
import { preview } from 'astro';
import { chromium } from '@playwright/test';

const server = await preview({ root: '.', server: { port: 4392 }, logLevel: 'error' });
const browser = await chromium.launch({ channel: 'chrome' });
// 210 by 66 mm, the shape of the CV's first block.
const page = await browser.newPage({ viewport: { width: 1260, height: 396 }, deviceScaleFactor: 2 });
// The cover keeps the dark paper, since its text is light.
await page.route('http://localhost:4392/', async (route) => {
  const response = await route.fetch();
  await route.fulfill({ response, body: (await response.text()).replaceAll('data-section="contact"', 'data-section="dark"') });
});
await page.goto('http://localhost:4392/');
await page.waitForSelector('html.gl');
await page.addStyleTag({
  content: `
    .dock, .finale-copy, .sign { visibility: hidden !important; }
    .finale { display: block !important; min-height: 0 !important; height: 100vh !important; padding: 0 !important; }
    .finale-stage { position: absolute !important; right: 3%; top: 5%; width: 39% !important; height: 90% !important; }`,
});
await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
// The pieces fly to their places first.
await page.waitForTimeout(6000);
await page.screenshot({ path: 'src/assets/cv-cover.jpg', type: 'jpeg', quality: 92 });
await browser.close();
await server.stop();
