import { Euler, Vector3 } from 'three';
import { DEPTH, DOCK_TURN, PARTS, RG_LEAN, RG_SIZE, RG_TURN } from '../src/scene/parts';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { cases } from '../src/i18n/content';
import { casePages, localPath, pathOf } from '../src/i18n/pages';
import { flight } from '../src/cases/pico/terrain/explore';
import { contrast, DEFAULT_FROM, makePalette } from '../src/live/palette';

/** Demos hydrate when they scroll into view; act only once React is attached. */
async function demo(page: Page, slug: string, part: string) {
  const root = page.locator(`#${slug} ${part}`);
  await root.scrollIntoViewIfNeeded();
  await expect(page.locator(`#${slug} astro-island[ssr]:has(${part})`)).toHaveCount(0);
  return root;
}

for (const path of ['/', '/es/', '/404.html']) {
  for (const scene of [true, false]) {
    test(`${path} has no accessibility violations or overflow, ${scene ? 'with' : 'without'} WebGL`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      if (!scene) await page.addInitScript(() => delete (window as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext);
      await page.goto(path);
      if (path !== '/404.html') {
        await expect(page.locator('.cm-content')).toBeVisible();
        await page.waitForSelector('html.gl, html:not(.has-gl)');
      }
      const axe = new AxeBuilder({ page });
      // Section grounds are painted on the canvas, which axe can't see. The run without
      // WebGL checks the same colors as CSS. Machines with no GPU, CI included, always get that layout.
      if (await page.locator('html.gl').count()) axe.disableRules('color-contrast');
      const result = await axe.analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }
}

test('the page is complete without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('[data-card] .name')).toHaveText('Ricardo Guillen I.');
  await expect(page.locator('.editor pre')).toContainText('contact-card');
  await expect(page.locator('.case')).toHaveCount(17);
  await expect(page.locator('.channel-main a')).toHaveAttribute('href', /^mailto:/);
  await context.close();
});

test('nothing moves when the scene arrives', async ({ page }) => {
  await page.addInitScript(() => {
    const store = window as unknown as { shift: number };
    store.shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) store.shift += (entry as unknown as { value: number }).value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/');
  await page.waitForSelector('html.gl, html:not(.has-gl)');
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.05);
});

test('text stays readable with any two colors', () => {
  let seed = 7;
  const channel = () => ((seed = (seed * 16807) % 2147483647) % 256).toString(16).padStart(2, '0');
  for (let i = 0; i < 2000; i++) {
    const [from, to] = [`#${channel()}${channel()}${channel()}`, `#${channel()}${channel()}${channel()}`];
    for (const { ground, ink } of Object.values(makePalette(from, to).sections)) {
      expect(contrast(ground, ink), `${from} to ${to} at ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

/** Reduced motion skips the editor's opening edit, so the document is still. */
async function editor(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.cm-content')).toBeVisible();
}
const paint = (page: Page) => page.evaluate(() => document.documentElement.style.getPropertyValue('--from'));
const ground = (page: Page) => page.evaluate(() => document.documentElement.style.getPropertyValue('--ground-hero'));

test('editor: HTML updates the card as you type, and Reset restores it', async ({ page }) => {
  await editor(page);
  await page.locator('.cm-line', { hasText: 'class="name"' }).click();
  await page.keyboard.press('Home');
  await page.keyboard.type('<p class="hi">Hello</p>');
  await expect(page.locator('[data-card] .hi')).toHaveText('Hello');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('[data-card] .hi')).toHaveCount(0);
});

test('editor: two colors repaint the page, and half-typed ones are ignored', async ({ page }) => {
  await editor(page);
  await page.getByRole('button', { name: 'Change the colors' }).click();
  const before = await ground(page);
  await page.getByLabel('--from').fill('#ffb199');
  expect(await paint(page)).toBe('#ffb199');
  expect(await ground(page)).not.toBe(before);
  await page.locator('.cm-line', { hasText: '--from:' }).click();
  await page.keyboard.press('End');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace');
  expect(await paint(page)).toMatch(/^#ffb1?9?9?/);
  await page.getByRole('button', { name: 'Reset' }).click();
  expect(await paint(page)).toBe(DEFAULT_FROM.toLowerCase());
  expect(await ground(page)).toBe(before);
});

test('editor: scripts and handlers never run', async ({ page }) => {
  await editor(page);
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('<div class="contact-card"><img src="x" onerror="window.hit=1"><script>window.hit=1</scr' + 'ipt><a href="javascript:window.hit=1">go</a></div>');
  await expect(page.locator('[data-card] a')).toHaveText('go');
  await expect(page.locator('[data-card] a')).not.toHaveAttribute('href');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { hit?: number }).hit)).toBeUndefined();
});

test('editor: the opening edit leaves the current title', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.cm-content')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.locator('[data-card] .title')).toHaveText('Web Platform Engineer', { timeout: 12000 });
});

test('languages point at each other', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Español' }).click();
  await expect(page).toHaveURL(/\/es\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

test('CV downloads exist in both languages', async ({ request }) => {
  for (const lang of ['en', 'es']) {
    const response = await request.get(`/cv/ricardo-guillen-cv-${lang}.pdf`);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('pdf');
  }
});

test('CV: both sheets hold their text, and every job leads to its case', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 1200 });
  for (const lang of ['en', 'es']) {
    await page.goto(`/cv/${lang}/`);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.sheet')).toHaveCount(2);
    const spills = await page.locator('.sheet').evaluateAll((sheets) => sheets.map((sheet) => {
      const room = sheet.getBoundingClientRect();
      const blocks = [...sheet.children].map((block) => block.getBoundingClientRect());
      return blocks.some((box, i) => box.bottom > room.bottom || (i > 0 && box.top < blocks[i - 1]!.bottom));
    }));
    expect(spills).toEqual([false, false]);
    const jobs = await page.locator('article h3 a').evaluateAll((all) => all.map((link) => link.getAttribute('href')!));
    expect(jobs).toHaveLength(6);
    await page.goto(lang === 'en' ? '/' : '/es/');
    for (const job of jobs) await expect(page.locator(new URL(job).hash)).toHaveCount(1);
  }
});

test('each case has its own typeface, its logo and a link to the company', async ({ page }) => {
  await page.goto('/');
  const faces = await page.locator('.case h2').evaluateAll((titles) => titles.map((title) => {
    // Two cases use the typeface of their company, Archivo, each in its own width.
    const { fontFamily, fontStretch } = getComputedStyle(title);
    return `${fontFamily.split(',')[0]} ${fontStretch}`;
  }));
  expect(new Set(faces).size).toBe(17);
  for (const host of ['carbonweb.co', 'moonrate.ai', 'pcrecruiter.com', 'credicomer.com.sv', 'alayacare.com', 'mercandu.com', 'contrata.com', 'doblegroup.com']) {
    const logo = page.locator(`.case-logo[href*="${host}"] img`);
    await logo.scrollIntoViewIfNeeded();
    await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }
});

test('career: every job leads to its cases, and own projects are not jobs', async ({ page }) => {
  await page.goto('/');
  const targets = await page.locator('.career-cases a').evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
  expect([...targets].sort()).toEqual(cases.filter((item) => !item.own).map((item) => `#${item.slug}`).sort());
});

test('cases: the three made at the agency say so', async ({ page }) => {
  for (const [path, words] of [['/', 'at the agency Elaniin|The agency Elaniin'], ['/es/', '[Ll]a agencia Elaniin']] as const) {
    await page.goto(path);
    for (const id of ['credicomer', 'alayacare', 'mercandu']) {
      await expect(page.locator(`#${id} .case-copy`)).toContainText(new RegExp(words));
      await expect(page.locator(`#${id} .case-role`)).toContainText('Elaniin');
    }
    await expect(page.locator('#career li', { hasText: 'Elaniin' }).locator('.career-cases a')).toHaveCount(3);
    for (const id of ['credicomer', 'alayacare', 'mercandu']) {
      await page.goto(`${path}work/${id}/`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Elaniin/);
    }
  }
});

test('work and projects are two groups, on the page and in the menu', async ({ page }) => {
  const groups = { work: cases.filter((item) => !item.own), projects: cases.filter((item) => item.own) };
  expect([groups.work.length, groups.projects.length]).toEqual([8, 9]);
  for (const [path, work, projects] of [['/', 'Work', 'Projects'], ['/es/', 'Trabajos', 'Proyectos']] as const) {
    await page.goto(path);
    const sections = await page.locator('main > section').evaluateAll((all) => all.map((section) => section.id));
    expect(sections).toEqual(['work', ...groups.work.map((item) => item.slug), 'projects', ...groups.projects.map((item) => item.slug), 'writing', 'career']);
    for (const [id, name] of [['work', work], ['projects', projects]] as const) {
      const links = groups[id].map((item) => `#${item.slug}`);
      await expect(page.locator(`#${id} h2`)).toHaveText(name);
      expect(await page.locator(`#${id} li a`).evaluateAll((all) => all.map((link) => link.getAttribute('href')))).toEqual(links);
      await expect(page.locator('.hero-bar').getByRole('link', { name, exact: true })).toHaveAttribute('href', `#${id}`);
      const group = page.locator(`.map-group:has(#map-${id})`);
      await expect(group.locator('.map-title')).toHaveText(name);
      expect(await group.locator('li a').evaluateAll((all) => all.map((link) => link.getAttribute('href')))).toEqual(links);
    }
  }
});

test('profile: articles, certificates and translated recommendations', async ({ page }) => {
  await page.goto('/es/');
  const older = page.locator('.earlier .articles li');
  await expect(older.first()).toBeHidden();
  await page.locator('.earlier summary').click();
  await expect(older).toHaveCount(9);
  await expect(older.first()).toBeVisible();
  const links = await page.locator('.writing h3 a, .articles a').evaluateAll((all) => all.map((link) => link.getAttribute('href')!));
  expect(new Set(links).size).toBe(19);
  expect(links.filter((link) => /^\/writing\/[\w-]+\/$/.test(link))).toHaveLength(10);
  expect(links.filter((link) => /^https:\/\/www\.linkedin\.com\/pulse\/[\w-]+\/$/.test(link))).toHaveLength(9);
  const covers = page.locator('.writing img');
  await expect(covers).toHaveCount(10);
  await covers.last().scrollIntoViewIfNeeded();
  await expect.poll(() => covers.last().evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('link', { name: 'Claude Certified Developer, Foundations' })).toHaveAttribute('href', /credly\.com/);
  await expect(page.locator('.quotes figcaption')).toHaveCount(6);
  await expect(page.locator('#credicomer .quotes figcaption a')).toHaveText(['Josué Montano', 'Oscar Magaña', 'Elvis Gómez']);
  await expect(page.locator('#pcrecruiter .quotes figcaption a')).toHaveText(['Amanda Morales Agüero', 'Gabriel Ungier', 'James Blair']);
  await expect(page.locator('.quotes figcaption', { hasText: 'traducido del inglés' })).toHaveCount(4);
  await page.goto('/');
  await expect(page.locator('.quotes figcaption', { hasText: 'translated from Spanish' })).toHaveCount(2);
});

test('decisions: six cases say what was chosen and why, in both languages', async ({ page }) => {
  for (const [path, why, whyAlone] of [['/', 'Why we chose it', 'Why I chose it'], ['/es/', 'Por qué lo elegimos', 'Por qué lo elegí']] as const) {
    await page.goto(path);
    await expect(page.locator('.decision')).toHaveCount(7);
    // Nobody named a cost for AlayaCare, or a cost and an alternative for voiding a flight, so the page does not show them.
    const rows = { carbonweb: [4], pcrecruiter: [4], alayacare: [3], contrata: [4], flightlog: [2, 3], moodoo: [4] };
    for (const [slug, counts] of Object.entries(rows)) {
      const decisions = page.locator(`#${slug} .decision`);
      await expect(decisions).toHaveCount(counts.length);
      for (const [i, count] of counts.entries()) {
        // Ricardo built Flight Log and Moodoo alone, so those decisions were not taken by a team.
        await expect(decisions.nth(i).getByText(['flightlog', 'moodoo'].includes(slug) ? whyAlone : why, { exact: true })).toHaveCount(1);
        await expect(decisions.nth(i).locator('dt')).toHaveCount(count);
      }
    }
  }
});

test('decisions and quotes: beside their title on a wide screen, below it on a phone', async ({ page }) => {
  await page.goto('/es/');
  const narrow = page.viewportSize()!.width < 760;
  for (const block of await page.locator('.decision, .quotes').all()) {
    const title = (await block.locator('h3').boundingBox())!;
    const body = (await block.locator(':scope > :last-child').boundingBox())!;
    if (narrow) {
      expect(body.y).toBeGreaterThanOrEqual(title.y + title.height);
      expect(body.x).toBeCloseTo(title.x, 0);
    } else expect(body.x).toBeGreaterThanOrEqual(title.x + title.width);
  }
});

test('articles: each edition has its own page', async ({ page }) => {
  await page.goto('/');
  const paths = await page.locator('.writing a[href^="/writing/"]').evaluateAll((all) => all.map((link) => link.getAttribute('href')!));
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://ryarturogi.github.io${path}`);
    await expect(page.locator('link[hreflang]')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Comment on LinkedIn' })).toHaveAttribute('href', /linkedin\.com\/pulse\//);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations, path).toEqual([]);
  }
});

test('articles: old ones say what has changed, and lead back to the list', async ({ page }) => {
  await page.goto('/writing/vercel-ai-sdk/');
  await expect(page.getByRole('complementary', { name: 'What has changed since, as of December 2026' })).toContainText('The current one is version 7');
  await expect(page.locator('.prose pre')).toHaveCount(2);
  await page.getByRole('link', { name: 'Writing', exact: true }).click();
  await expect(page).toHaveURL(/\/#writing$/);
  await expect(page.locator('#writing')).toBeInViewport();
});

test('links: arriving from another page lands on the section', async ({ page }) => {
  for (const id of ['writing', 'career', 'doble']) {
    await page.goto('/about/');
    await page.evaluate((hash) => { location.href = `/#${hash}`; }, id);
    await page.waitForURL(`**/#${id}`);
    await page.waitForSelector('html.arrived.gl, html.arrived:not(.has-gl)');
    await page.waitForTimeout(300);
    // Without a GPU the room saved for the glass goes after arriving.
    expect(Math.abs(await page.locator(`#${id}`).evaluate((section) => section.getBoundingClientRect().top)), id).toBeLessThan(3);
  }
});

test('articles: the certificate article says the certificate is already earned', async ({ page }) => {
  await page.goto('/writing/claude-cert/');
  const note = page.getByRole('complementary', { name: 'Author’s note, December 2026' });
  await expect(note).toContainText('dated September 2026');
  await expect(note.getByRole('link')).toHaveAttribute('href', /credly\.com\/badges\//);
});

test('loading: saved space keeps the button under the pointer', async ({ page }) => {
  await page.goto('/');
  const load = await demo(page, 'carbonweb', '.load');
  await load.getByRole('button', { name: 'Load both pages' }).click();
  const [without, saved] = [load.getByRole('region', { name: 'Without saved space' }), load.getByRole('region', { name: 'With saved space', exact: true })];
  await expect(without.getByRole('status')).toContainText('no longer on the button');
  await expect(without.getByRole('status')).not.toContainText('0.00');
  await expect(saved.getByRole('status')).toContainText('0.00');
  await expect(saved.getByRole('status')).toContainText('The button never moved');
});

test('rates: only rooms that keep every need replace the booking', async ({ page }) => {
  await page.goto('/');
  const rates = await demo(page, 'moonrate', '.rates');
  const nights = rates.getByRole('slider', { name: 'Nights before check-in' });
  await nights.fill('0');
  await expect(rates.locator('[data-main]')).toContainText('$214');
  await nights.fill('28');
  await expect(rates.locator('[data-main]')).toContainText('$168');
  await expect(rates.locator('.rates-log')).toContainText('no free cancellation');
  await expect(rates.locator('.rates-log')).toContainText('it costs more than yours');
  await nights.fill('10');
  await expect(rates.locator('[data-main]')).toContainText('$171');
  await rates.getByLabel('Sea view').check();
  await expect(rates.locator('[data-main]')).toContainText('$203');
});

test('shop: a declined card moves nothing, and an approved one moves both sides', async ({ page }) => {
  await page.goto('/');
  const shop = await demo(page, 'mercandu', '.shop');
  const mug = shop.locator('[data-item="1"]');
  await shop.getByLabel('Price: Clay mug').fill('10');
  await expect(mug).toContainText('$10.00');
  await shop.getByRole('button', { name: 'Buy Clay mug' }).click();
  await shop.getByRole('radio', { name: '3 payments' }).check();
  await expect(shop.locator('.shop-parts')).toHaveText('One of $3.34 and 2 of $3.33');
  const declines = shop.getByRole('switch', { name: 'The bank declines the card' });
  await declines.check();
  await shop.getByRole('button', { name: 'Pay $10.00' }).click();
  await expect(shop.getByRole('alert')).toContainText('Nothing was charged');
  await expect(mug).toContainText('1 left');
  await declines.uncheck();
  await shop.getByRole('button', { name: 'Pay $10.00' }).click();
  await expect(shop.getByText('Paid. The seller has the order.')).toBeVisible();
  await expect(mug).toContainText('Sold out');
  await expect(mug.getByRole('button')).toBeDisabled();
  await shop.getByRole('button', { name: 'Mark as shipped #1041' }).click();
  await expect(shop.locator('.shop-orders')).toContainText('Shipped');
});

test('campaign: the words reach all three places, and typed HTML stays text', async ({ page }) => {
  await page.goto('/');
  const mail = await demo(page, 'doble', '.mail');
  await mail.getByLabel('Title').fill('<img src=x onerror="window.hit=1"> Sale');
  for (const place of ['.mail-view', '.mail-landing', '.mail-result']) await expect(mail.locator(place)).toContainText('<img src=x');
  expect(await page.evaluate(() => (window as unknown as { hit?: number }).hit)).toBeUndefined();
  await expect(mail.locator('.mail-view img')).toHaveCount(1);
  await mail.getByRole('radio', { name: 'Images blocked' }).check();
  await expect(mail.locator('.mail-view img')).toHaveCount(0);
  await expect(mail.locator('.mail-view')).toContainText('A chart that goes up');
  await mail.getByRole('radio', { name: 'An old desktop client' }).check();
  await expect(mail.locator('.mail-view table').first()).toHaveCSS('border-top-left-radius', '0px');
});

test('plans: the button charges the chosen plan', async ({ page }) => {
  await page.goto('/');
  const plans = await demo(page, 'contrata', '.plans');
  await plans.getByRole('radio', { name: /By the month/ }).check();
  await plans.getByRole('button', { name: 'Pay RD$900' }).click();
  await expect(plans.getByRole('status')).toContainText('renews in one month');
  await plans.getByRole('button', { name: 'Change the plan' }).click();
  await expect(plans.getByRole('button', { name: 'Pay RD$900' })).toBeVisible();
});

test('workbench: tokens change one version, props change both', async ({ page }) => {
  await page.goto('/');
  const bench = await demo(page, 'pcrecruiter', '.bench');
  const rows = bench.locator('.candidate');
  await bench.getByRole('radio', { name: 'PCR9' }).check();
  await bench.getByLabel('Corner').fill('30');
  await expect(rows.nth(0)).toHaveCSS('border-top-left-radius', '30px');
  await expect(rows.nth(1)).toHaveCSS('border-top-left-radius', '18px');
  await bench.getByRole('radio', { name: 'compact' }).check();
  await bench.getByRole('button', { name: 'Shortlist' }).first().click();
  await expect(bench.getByRole('button', { name: 'Shortlisted' })).toHaveCount(2);
  await expect(bench.locator('.bench-code')).toContainText('size="compact"');
  await expect(bench.locator('.bench-code')).toContainText('--radius: 30px');
});

test('workbench: its own test operates the component and passes', async ({ page }) => {
  await page.goto('/');
  const bench = await demo(page, 'pcrecruiter', '.bench');
  await bench.getByRole('button', { name: 'Run the test' }).click();
  await expect(bench.getByText('5 of 5 checks passed')).toBeVisible({ timeout: 10_000 });
});

test('rewrite: the edge moves with the keyboard', async ({ page }) => {
  await page.goto('/');
  const rewrite = await demo(page, 'pcrecruiter', '.rewrite');
  const edge = rewrite.getByRole('slider');
  await edge.focus();
  await page.keyboard.press('Home');
  await expect(edge).toHaveValue('0');
  await expect(rewrite).toHaveAttribute('style', /--edge-at:\s*0%/);
});

test('bank: a wrong code stays out, and three of them replace it', async ({ page }) => {
  await page.goto('/');
  const bank = await demo(page, 'credicomer', '.bank');
  const code = bank.getByLabel('Six-digit code');
  const open = bank.getByRole('button', { name: 'Open the statement' });
  await code.fill('12');
  await open.click();
  await expect(bank.getByRole('alert')).toContainText('six digits');
  for (const message of ['2 tries left', '1 try left', 'new one above']) {
    await code.fill('000000');
    await open.click();
    await expect(bank.getByRole('alert')).toContainText(message);
  }
  await expect(bank.locator('.access-code b')).not.toHaveText('471 902');
  await bank.getByRole('button', { name: 'Fill in the code' }).click();
  await open.click();
  await expect(bank.getByRole('region', { name: 'Statement' })).toBeVisible();
});

test('bank: bad amounts stop, the money moves once, and the statement shows it', async ({ page }) => {
  await page.goto('/');
  const bank = await demo(page, 'credicomer', '.bank');
  await bank.getByRole('button', { name: 'Fill in the code' }).click();
  await bank.getByRole('button', { name: 'Open the statement' }).click();
  const amount = bank.getByLabel('Amount');
  for (const [value, message] of [['0', 'above zero'], ['9999', 'more than this account'], ['abc', 'above zero']] as const) {
    await amount.fill(value);
    await bank.getByRole('button', { name: 'Review transfer' }).click();
    await expect(bank.getByRole('alert')).toContainText(message);
  }
  await amount.fill('100.10');
  await bank.getByRole('button', { name: 'Review transfer' }).click();
  const seal = await bank.locator('.sealed .seal path').first().getAttribute('d');
  const hold = bank.getByRole('button', { name: 'Hold to send' });
  await hold.click();
  await expect(bank.getByText('Keep holding')).toBeVisible();
  await hold.focus();
  await page.keyboard.down('Enter');
  await expect(bank.getByRole('heading', { name: 'Sent' })).toBeVisible();
  await page.keyboard.up('Enter');
  await expect(bank.locator('.statement-head')).toContainText('$1,742.40');
  const row = bank.locator('.statement tbody tr');
  await expect(row).toHaveCount(4);
  await expect(row.first()).toContainText('Transfer to Marisol Peña');
  expect(await row.first().locator('.seal path').first().getAttribute('d')).toBe(seal);
});

test('care: messages queue offline and leave in order', async ({ page }) => {
  await page.goto('/');
  const care = await demo(page, 'alayacare', '.care');
  await care.locator('.switch').click();
  await care.getByRole('button', { name: 'Confirm the visit' }).click();
  await care.getByLabel('Write to the care team').fill('Second message');
  await care.getByRole('button', { name: 'Send' }).click();
  await expect(care.getByText('2 waiting')).toBeVisible();
  await care.locator('.switch').click();
  const mine = care.locator('.bubble[data-mine="true"]');
  await expect(mine.nth(0)).toHaveAttribute('data-status', 'delivered');
  await expect(mine.nth(1)).not.toHaveAttribute('data-status', 'delivered', { timeout: 200 });
  await expect(mine.nth(1)).toHaveAttribute('data-status', 'delivered');
  await expect(care.getByRole('log')).toContainText('confirmed for 10:30');
  await expect(care.getByRole('log')).toContainText('Someone on the team will read this');
});

test('care: the chat follows the flow as it is edited', async ({ page }) => {
  await page.goto('/');
  const care = await demo(page, 'alayacare', '.care');
  await care.getByLabel('If they choose').first().fill('Is it today?');
  await care.getByLabel('It answers').first().fill('Yes, at noon.');
  await care.getByRole('button', { name: 'Is it today?' }).click();
  await expect(care.getByRole('log')).toContainText('Yes, at noon.');
});

test('addresses: old ones redirect, unknown ones do not', async ({ page }) => {
  await page.goto('/');
  const move = await demo(page, 'contrata', '.move');
  const result = move.getByRole('status');
  for (const [address, status, text] of [['/category/plomeros/', '301', '/services/plomeros'], ['/?p=482', '301', '/guides/como-contratar-un-plomero'], ['/services/plomeros', '200', 'Plumbers near you'], ['/category/constructor/', '404', 'Nothing lived here'], ['/wp-login.php', '404', 'Nothing lived here']] as const) {
    await move.getByLabel('Old address').fill(address);
    await expect(result).toContainText(status);
    await expect(result).toContainText(text);
  }
});

test('flight: one entry moves every account, and voiding it puts them back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const flight = await demo(page, 'flightlog', '.flight');
  const accounts = () => flight.locator('.flight-deck [role="img"], .flight-deck [data-account]').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') ?? one.textContent));
  const before = await accounts();
  expect(before).toEqual(['Hobbs: 2418.6', 'Tach: 1932.4', '5.6 h', 'US$0', 'US$0', 'Hours to inspection: 21.4']);
  // What the flight will take is on the glass before it is logged.
  await expect(flight.locator('.flight-deck [data-next] dd')).toHaveText(['4.1 h', '20.2 h']);
  const log = flight.getByRole('button', { name: 'Log the flight' });
  await log.click();
  // 99 nautical miles: 1.5 h on the Hobbs at 180 and 30 dollars, and 1.2 h on the Tach.
  const after = ['Hobbs: 2420.1', 'Tach: 1933.6', '4.1 h', 'US$270', 'US$45', 'Hours to inspection: 20.2'];
  expect(await accounts()).toEqual(after);

  // Alone, nobody earns the hours. This one leaves the student in debt, and is saved anyway.
  await flight.getByRole('button', { name: /Samaná$/ }).click();
  await flight.getByRole('button', { name: /Punta Cana$/ }).click();
  await flight.getByRole('radio', { name: 'Student alone' }).check();
  await log.click();
  await log.click();
  await expect(flight.getByRole('status')).toContainText('The balance goes below zero');
  expect((await accounts())[4]).toBe('US$45');

  for (const id of [3, 2]) {
    await flight.getByRole('button', { name: `Void ${id}:` }).click();
    await flight.getByRole('button', { name: 'Wrong student' }).click();
  }
  await expect(flight.locator('.flight-book li')).toHaveCount(3);
  await expect(flight.locator('.flight-book li strong')).toHaveText(['Void: Wrong student', 'Void: Wrong student']);
  // The accounts go back, and the clocks in the airplane do not.
  expect((await accounts()).filter((one) => !/^(Hobbs|Tach)/.test(one!))).toEqual(after.filter((one) => !/^(Hobbs|Tach)/.test(one)));
  expect((await accounts())[0]).not.toBe(after[0]);
});

test('flight: the school screen follows the logbook and never names a student', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const flight = await demo(page, 'flightlog', '.flight');
  const wall = await demo(page, 'flightlog', '.wall');
  const today = wall.locator('.tv-rows').first().locator('li');
  await expect(today).toHaveCount(1);
  await flight.getByRole('button', { name: 'Log the flight' }).click();
  await expect(today).toHaveCount(2);
  await expect(today.first()).toContainText('Santiago, Samaná, Santiago');
  await expect(wall.locator('.tv')).not.toContainText(/Elena Cruz|Luis Peña/);

  await wall.getByRole('radio', { name: 'The office, signed in' }).check();
  await expect(wall.locator('.tv')).toContainText('Elena Cruz has 4.1 h left');
  await flight.getByRole('radio', { name: 'Night' }).check();
  await expect(wall.locator('.tv')).toHaveAttribute('data-night', 'true');
  const { violations } = await new AxeBuilder({ page }).include('.flight').include('.tv').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);

  await flight.getByRole('button', { name: 'Void 1:' }).click();
  await flight.getByRole('button', { name: 'Wrong student' }).click();
  await expect(today).toHaveCount(1);
});

test('flight: the map follows the logbook, and a route changes no money', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const flight = await demo(page, 'flightlog', '.flight');
  const routes = await demo(page, 'flightlog', '.routes');
  const samana = routes.getByRole('button', { name: /^Santiago, Samaná/ });
  await expect(samana).toContainText('8 flights');
  await expect(samana).toContainText('50 NM. Course 100°, back 280°');
  await flight.getByRole('button', { name: 'Log the flight' }).click();
  await expect(samana).toContainText('9 flights');
  await flight.getByRole('button', { name: 'Void 1:' }).click();
  await flight.getByRole('button', { name: 'Wrong student' }).click();
  await expect(samana).toContainText('8 flights');

  const money = await flight.locator('.flight-deck [data-account]').allTextContents();
  await routes.getByRole('button', { name: 'Barahona', exact: true }).click();
  await expect(routes.getByRole('button', { name: /^Santiago, Barahona/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(routes.getByRole('status')).toContainText('Only the map changed');
  expect(await flight.locator('.flight-deck [data-account]').allTextContents()).toEqual(money);

  for (const look of ['Cockpit', 'Chart']) {
    await routes.getByRole('radio', { name: look }).check();
    const { violations } = await new AxeBuilder({ page }).include('.routes').analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
  }
});

test('day: the hour moves the photograph, with and without WebGL', async ({ page }) => {
  await page.addInitScript(() => delete (window as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext);
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : get.call(this, kind as '2d', ...(rest as [])); } as typeof get;
  });
  await page.goto('/');
  const day = await demo(page, 'oconuco', '.day');
  await expect(day.locator('.day-clock')).toHaveText('06:10');
  await day.getByRole('slider', { name: 'Hour of the day' }).fill('3');
  await expect(day.locator('.day-clock')).toHaveText('21:00');
  await expect(day.locator('.day-title')).toHaveText('Your tent, among the trees');
  await expect(day.getByRole('img', { name: /Two tents/ })).toBeVisible();
  await expect(day).not.toHaveAttribute('data-alive');
  await day.getByRole('button', { name: 'Play the day' }).click();
  await expect(day.locator('.day-clock')).toHaveText('21:50', { timeout: 15_000 });
  await expect(day.getByRole('button', { name: 'Play the day' })).toBeVisible();
});

test('tula: one sentence fills in the sheet, and a night only takes the people who fit', async ({ page }) => {
  await page.goto('/');
  const tula = await demo(page, 'oconuco', '.tula');
  const total = tula.locator('[data-total] dd');
  const last = tula.getByRole('log').locator('li').last();
  const say = async (words: string) => { await tula.getByRole('textbox').fill(words); await page.keyboard.press('Enter'); };

  await say('January 15 to 17, 8 of us with 2 children');
  await expect(last).toContainText('only room for 6, and you are 8');
  await expect(tula.getByRole('button', { name: 'January 15, room for 6' })).toBeDisabled();
  await say('January 22 to 24');
  await expect(last).toContainText('a retreat has the whole farm');
  await say('from the 18th to the 20th');
  await expect(last).toContainText('January 18 to 20, 8 people');
  await tula.getByRole('button', { name: 'All the meals' }).click();
  await expect(tula.locator('.tula-sheet')).toContainText('How you arriveNot yet');
  await tula.getByRole('button', { name: 'In our own 4x4' }).click();
  await expect(last).toContainText('Your sheet is complete');
  // Eight people, two nights: 12,000 for the tents and 22,400 for the meals. The taxes are in the prices.
  await expect(total).toHaveText('RD$34,400');
  const { violations } = await new AxeBuilder({ page }).include('.tula').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);

  // The same, with the calendar.
  await tula.getByRole('button', { name: 'Start again' }).click();
  await tula.getByRole('button', { name: /^January 18,/ }).click();
  await tula.getByRole('button', { name: /^January 19,/ }).click();
  await tula.getByRole('button', { name: 'Use these dates' }).click();
  await expect(last).toContainText('January 18 to 19, 2 people');
  await expect(total).toHaveText('RD$1,500');
  // A guided hike needs three.
  await tula.getByRole('button', { name: 'Only breakfast' }).click();
  await expect(tula.getByRole('button', { name: 'Guided hike' })).toHaveCount(0);
  await say('now we are 3');
  await tula.getByRole('button', { name: 'Guided hike' }).click();
  await expect(total).toHaveText('RD$6,300');
  await say('we are 2');
  await expect(last).toContainText('goes from 3 people on');
});

test('road: every place has its own time, and the climb says where you are', async ({ page }) => {
  await page.goto('/');
  const road = await demo(page, 'oconuco', '.road');
  await expect(road.locator('.road-time')).toHaveText('2 h 30 min on the road');
  // From the south there is one leg less.
  await road.getByRole('radio', { name: 'Baní' }).check();
  await expect(road.locator('.road-time')).toHaveText('2 h 30 min on the road');
  await expect(road.locator('ol li')).toHaveCount(2);
  await road.getByRole('radio', { name: 'Punta Cana' }).check();
  await expect(road.locator('.road-time')).toHaveText('5 h 15 min on the road');
  await road.getByRole('slider', { name: 'Drive the climb' }).fill('9.6');
  await expect(road.locator('.road-place')).toHaveText('The top9.6 km, 1,135 m high');
  const { violations } = await new AxeBuilder({ page }).include('.road').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
});

test('carta: marked dishes are spread over the days, and a special needs a table', async ({ page }) => {
  await page.goto('/');
  const carta = await demo(page, 'oconuco', '.carta');
  await expect(carta.getByRole('button', { name: 'Lunch', exact: true })).toBeHidden();
  await carta.getByRole('button', { name: 'Untie it and open' }).click();
  await expect(carta.locator('.carta-cover')).toHaveCount(0);
  await expect(carta.getByRole('heading', { name: 'Breakfast' })).toBeFocused();
  await carta.getByRole('checkbox', { name: 'Mangú with eggs' }).check();
  await carta.getByRole('button', { name: 'Turn to: Lunch' }).click();
  await carta.getByRole('checkbox', { name: 'Seven-meat sancocho' }).check();
  for (const dish of ['Small corn cakes', 'Pork loin with plantain', 'Pig from the clay oven']) await carta.getByRole('checkbox', { name: dish }).check();
  // One special for each visit: the second takes the place of the first.
  await expect(carta.getByRole('checkbox', { name: 'Seven-meat sancocho' })).not.toBeChecked();
  await expect(carta.locator('[data-leaving]')).toHaveCount(0);
  const axe = async () => {
    const { violations } = await new AxeBuilder({ page }).include('.carta').analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
  };
  await axe();

  await carta.getByRole('navigation').getByRole('button', { name: 'Your menu' }).click();
  const days = carta.locator('.carta-plan > ol > li');
  await expect(days).toHaveCount(3);
  await expect(days.nth(0)).toContainText('Small corn cakes + Pork loin with plantain');
  await expect(days.nth(1)).toContainText('Pig from the clay oven');
  await expect(days.nth(2)).toContainText('Pork loin with plantain');
  // Four adults: two breakfasts (3,840), two mains (6,240), one starter (1,280) and one pig for the table (3,200).
  await expect(carta.locator('.carta-total output')).toHaveText('RD$14,560');
  await carta.getByRole('button', { name: 'Adults: One less' }).click();
  await expect(carta.locator('.carta-plan [role="status"]')).toContainText('Pig from the clay oven: needs 4 adults or more');
  await expect(carta.locator('.carta-total output')).toHaveText('RD$10,860');
  await expect(carta.locator('[data-leaving]')).toHaveCount(0);
  await axe();
});

test('build: a shape only takes its own walls, and the design goes to the real site', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : get.call(this, kind as '2d', ...(rest as [])); } as typeof get;
  });
  await page.goto('/');
  const build = await demo(page, 'oconuco', '.build');
  const wall = (name: string) => build.getByRole('radio', { name, exact: true });
  const link = build.getByRole('link', { name: 'Open this house in Oconuco' });
  await expect(build.getByRole('img', { name: 'Dome, walls: Superadobe, in Rancho Arriba' })).toBeVisible();
  await expect(wall('Wood')).toBeDisabled();
  await wall('Cabin').check();
  await wall('Wood').check();
  await wall('Samaná').check();
  await build.getByRole('slider', { name: 'Size' }).fill('60');
  await expect(build.getByRole('img', { name: 'Cabin, walls: Wood, in Samaná' })).toBeVisible();
  await expect(link).toHaveAttribute('href', 'https://oconuco.vercel.app/en/bioconstruction?obra=cabin-madera-60-2-thatch#solicitud');
  // A dome cannot be raised with planks, so it goes back to the sacks of earth.
  await wall('Dome').check();
  await expect(wall('Superadobe')).toBeChecked();
  // Without a graphics card there is nothing to raise or to turn, only the finished house.
  await expect(build).not.toHaveAttribute('data-alive');
  await expect(build.getByRole('button', { name: 'Raise it' })).toBeHidden();
  const { violations } = await new AxeBuilder({ page }).include('.build').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
});

test('build: a house can be entered, furnished and left, with the keyboard too', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const build = await demo(page, 'oconuco', '.build');
  const stage = build.locator('.build-stage');
  test.skip((await page.locator('html.gl').count()) === 0, 'Needs a GPU');
  await stage.scrollIntoViewIfNeeded(); // On a phone the choices are taller than the screen, and the house only wakes up in sight.
  await expect(build).toHaveAttribute('data-alive', { timeout: 30_000 });
  await build.getByRole('button', { name: 'Go inside' }).click();
  await expect(stage).toHaveAttribute('data-inside', 'walk', { timeout: 40_000 });
  await expect(stage.getByRole('status')).toHaveText('You are inside the house');
  await stage.getByRole('radio', { name: 'Mountain' }).check({ force: true });
  await expect(build.locator('a.button')).toHaveAttribute('href', /-montana#/);
  await stage.getByRole('button', { name: 'By night' }).click();
  await expect(stage.getByRole('button', { name: 'By day' })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('.build-stage').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
  await stage.getByRole('application').press('Escape');
  await expect(stage).not.toHaveAttribute('data-inside');
  await expect(build.getByRole('button', { name: 'Go inside' })).toBeFocused();
});

test('hour: the mood picks the songs, and the service what can be done with them', async ({ page }) => {
  await page.goto('/');
  const hour = await demo(page, 'moodoo', '.hour');
  const titles = () => hour.locator('.hour-list b').allTextContents();
  const dusk = await titles();
  await hour.getByRole('radio', { name: 'Heat' }).check();
  const heat = await titles();
  expect(heat).not.toEqual(dusk);
  await hour.getByRole('radio', { name: 'Deezer' }).check();
  expect(await titles()).toEqual(heat);
  await expect(hour.locator('.hour-says')).toContainText('30 seconds');

  const first = hour.locator('.hour-list button').first();
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await hour.getByRole('button', { name: 'Stop' }).click();
  await expect(first).toHaveAttribute('aria-pressed', 'false');
  await hour.getByRole('radio', { name: 'Amazon Music' }).check();
  await first.click();
  await expect(hour.locator('.hour-says')).toContainText(`open “${heat[0]}” in Amazon Music`);
  await expect(hour.locator('[data-playing="true"]')).toHaveCount(0);

  // The name is a switch: it starts the hour and stops it.
  const name = hour.getByRole('switch', { name: 'The next hour' });
  await expect(name).toBeDisabled();
  await hour.getByRole('radio', { name: 'YouTube Music' }).check();
  await name.click();
  await expect(name).toBeChecked();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  // Without searches, the songs it had found stay and the rest comes from its own list.
  await hour.getByRole('checkbox', { name: 'No searches left today' }).check();
  await expect(name).not.toBeChecked();
  expect((await titles()).slice(0, 3)).toEqual(heat.slice(0, 3));
  await expect(hour.locator('[data-kept]').first()).toContainText('from its own list');
  const { violations } = await new AxeBuilder({ page }).include('.hour').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
});

test('kaleidoscope: more energy is a star with more points, and one song plays at a time', async ({ page }) => {
  await page.goto('/');
  const star = await demo(page, 'moodoo', '.star');
  await expect(star).toContainText('a star with 8 points');
  await star.getByRole('radio', { name: 'Heat' }).check();
  await expect(star).toContainText('a star with 12 points');
  await star.getByRole('slider', { name: 'Energy' }).fill('10');
  await expect(star).toContainText('a star with 6 points');
  await star.getByRole('radio', { name: 'Mandala' }).check();
  await star.getByRole('button', { name: 'Play the song' }).click();
  await expect(star.locator('.star-song')).toHaveText('AsfaltoLas Nueve');
  await expect(star.getByRole('button', { name: 'Stop' })).toBeVisible();
  // A song in the list takes the place of this one.
  await (await demo(page, 'moodoo', '.hour')).locator('.hour-list button').first().click();
  await expect(star.getByRole('button', { name: 'Play the song' })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('.star').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
});

const clean = async (page: Page, selector: string) => {
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((one) => one instanceof CSSTransition).length)).toBe(0);
  const { violations } = await new AxeBuilder({ page }).include(selector).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
};

test('garage: the key starts the engine, and leaving stops it', async ({ page }) => {
  await page.goto('/');
  const garage = await demo(page, 'amazonas', '.garage');
  await expect(garage).toHaveAttribute('data-state', /ready|failed/, { timeout: 20_000 });
  const key = garage.locator('.garage-key');
  await expect(key).toHaveAttribute('aria-pressed', 'false');
  await key.click();
  await expect(key).toHaveAttribute('aria-pressed', 'true');
  await expect(garage.locator('.garage-rpm b')).not.toHaveText('0');
  await clean(page, '.garage');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(key).toHaveAttribute('aria-pressed', 'false');
});

test('roll call: without signal the board keeps what it knew, and the ride does not close', async ({ page }) => {
  await page.goto('/');
  const roll = await demo(page, 'amazonas', '.roll');
  const lack = roll.locator('.roll-lack');
  const rows = roll.locator('.roll-board tr[data-lack]');
  await expect(rows).toHaveCount(2);
  const before = await lack.textContent();
  await roll.locator('.roll-next').click();
  await expect(roll.locator('.roll-refused')).toBeVisible();
  const signal = roll.locator('.switch input');
  await signal.click();
  // Marea and Canela are still on the road.
  for (const row of [2, 4]) await roll.locator('.roll-screen li').nth(row).getByRole('button').nth(1).click();
  await expect(lack).toHaveText(before!);
  await clean(page, '.roll');
  await signal.click();
  await expect(rows).toHaveCount(0);
  await roll.locator('.roll-next').click();
  await expect(roll.locator('.roll-refused')).toBeEmpty();
});

test('climb: night falls on the way up, and it depends on how you go', async ({ page }) => {
  await page.goto('/');
  const climb = await demo(page, 'sierrecity', '.climb');
  await expect(climb).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  const plate = climb.locator('.climb-plate');
  await expect(plate).toContainText('Mata Grande');
  await climb.locator('.climb-slide li button').last().click();
  await expect(plate).toContainText('Sierrecity');
  await expect(climb.locator('.climb-read')).toContainText('1,268 m');
  const onFoot = await climb.locator('.climb-note').textContent();
  await climb.locator('input[value="moto"]').check();
  await expect(climb.locator('.climb-note')).not.toHaveText(onFoot!);
  await clean(page, '.climb');
});

test('deck: a date of birth chooses the card, and never leaves the page', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  await page.goto('/');
  const deck = await demo(page, 'sierrecity', '.deck');
  await deck.locator('.deck-draw').click();
  await expect(deck.locator('.deck-says h4, .deck-says b').first()).toBeVisible();
  for (const [date, card] of [['1969-07-20', 'The Magician'], ['2000-01-01', 'The Hermit'], ['1990-07-14', 'The Chariot']] as const) {
    await deck.locator('#deck-date').fill(date);
    await deck.locator('.deck-born button').click();
    await expect(deck.locator('.deck-says')).toContainText(card);
  }
  expect(sent.filter((line) => /1969|1990-07/.test(line))).toEqual([]);
  await clean(page, '.deck');
});

test('urgency: an AI can raise the answer, and never lower it', async ({ page }) => {
  await page.goto('/');
  const urgency = await demo(page, 'vitalcheck', '.urgency');
  const answer = urgency.locator('.urgency-answer b[data-level]');
  const says = urgency.locator('[name="urgency-ai"]');
  await expect(says).toHaveCount(5);
  // Rosa's rules say 'soon': three choices leave it there or raise it, and a lower one or silence changes nothing.
  const seen = new Set<string | null>();
  for (let i = 0; i < 5; i++) { await says.nth(i).check(); seen.add(await answer.getAttribute('data-level')); }
  expect([...seen].sort()).toEqual(['emergency', 'soon', 'urgent']);
  await urgency.locator('[name="urgency-danger"]').last().check();
  await expect(answer).toHaveAttribute('data-level', 'emergency');
  await clean(page, '.urgency');
});

test('mountain: nothing arrives until it is asked for, and then every stop can be reached', async ({ page }) => {
  test.setTimeout(90_000);
  const heavy: string[] = [];
  page.on('request', (request) => { if (/\/(models|scans|materials|height)[^/]*\.(webp|bin)$/.test(request.url())) heavy.push(request.url()); });
  await page.goto('/');
  const peak = await demo(page, 'picoduarte', '.peak');
  await expect(peak.getByRole('img', { name: /^The summit of Pico Duarte/ })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('.peak').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
  expect(heavy).toEqual([]);
  test.skip((await page.locator('html.gl').count()) === 0, 'Needs a GPU');
  await peak.getByRole('button', { name: 'Open the mountain in 3D' }).click();
  await expect(peak).toHaveAttribute('data-state', 'ready', { timeout: 60_000 });
  await peak.getByRole('button', { name: /^La Compartición/ }).click();
  await expect(peak.locator('.peak-says')).toContainText('the last night before the summit');
  await expect(peak.locator('.peak-read')).toContainText('2,450 m');
  await peak.getByRole('button', { name: 'Fly the route' }).click();
  await expect(peak.getByRole('button', { name: 'Pause' })).toBeVisible();
  await peak.getByRole('slider', { name: 'Where you are on the climb' }).fill('0');
  await expect(peak.locator('.peak-read')).toContainText('0.0 km');
  await peak.getByRole('button', { name: 'Pause' }).click();
  await expect(peak.getByRole('button', { name: 'Fly the route' })).toBeVisible();
});

test('mountain: a long flight leaves at once, and lands softly', () => {
  const from = { x: 0, z: 0, distance: 15, heading: 0, tilt: 44 };
  const to = { x: 10, z: 0, distance: 15, heading: 0, tilt: 44 };
  const gone = (share: number) => flight(from, to, share).x / 10;
  expect(gone(0)).toBe(0);
  expect(gone(1)).toBe(1);
  // A long flight takes up to 4.6 seconds, so 5% of it is under a quarter of a second.
  expect(gone(0.05)).toBeGreaterThan(0.015);
  expect(1 - gone(0.95)).toBeLessThan(0.002);
  for (let i = 1; i <= 100; i++) expect(gone(i / 100)).toBeGreaterThanOrEqual(gone((i - 1) / 100));
});

test('mountain: without WebGL the picture stays, and says why', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : get.call(this, kind as '2d', ...(rest as [])); } as typeof get;
  });
  await page.goto('/es/');
  const peak = await demo(page, 'picoduarte', '.peak');
  await peak.getByRole('button', { name: 'Abrir la montaña en 3D' }).click();
  await expect(peak.locator('.peak-says')).toContainText('no puede mostrar la montaña en 3D', { timeout: 30_000 });
  await expect(peak.getByRole('button', { name: 'Volar la ruta' })).toBeDisabled();
});

test('crew: half a guide becomes a whole one, and the price follows', async ({ page }) => {
  await page.goto('/');
  const crew = await demo(page, 'picoduarte', '.crew');
  await expect(crew.getByRole('img', { name: '3 hikers, 2 guides, 4 mules and a cook' })).toBeVisible();
  // Three people for three days: 21,600 + 15,600 + 8,400 + 9,600 + 7,500 + 5,760 + 600.
  await expect(crew.locator('.crew-total')).toContainText('RD$69,060');
  await expect(crew.locator('.crew-each')).toContainText('RD$23,020');
  await crew.getByRole('slider', { name: 'Hikers' }).fill('9');
  await expect(crew.getByRole('img', { name: '9 hikers, 5 guides, 10 mules and 2 cooks' })).toBeVisible();
  await crew.getByRole('radio', { name: '4' }).check();
  await expect(crew.locator('.crew-bill')).toContainText('72 meals');
  const { violations } = await new AxeBuilder({ page }).include('.crew').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
});

test('parcel: the library keeps what a line of code breaks', async ({ page }) => {
  await page.goto('/');
  const parcel = await demo(page, 'libraries', '.parcel');
  const [hand, library] = [parcel.locator('[data-way="hand"]'), parcel.locator('[data-way="library"]')];
  await expect(library.locator('output')).toHaveText('ëoZ 👩‍🚀 éfaC');
  await expect(hand).toHaveAttribute('data-state', 'broken');
  await parcel.getByRole('textbox').fill('box');
  await expect(hand).toHaveAttribute('data-state', 'same');

  await parcel.getByRole('radio', { name: 'Add numbers' }).check();
  await expect(hand.locator('output')).toHaveText('0.6000000000000001');
  await expect(library.locator('output')).toHaveText('0.6');
  await parcel.getByRole('textbox').fill('0.1, box');
  await expect(parcel.locator('.parcel-says')).toHaveText('Write numbers with commas between them.');
  await parcel.getByRole('radio', { name: 'Merge objects' }).check();
  await expect(library.locator('output')).toContainText('"tape":true');
  await expect(hand.locator('output')).not.toContainText('tape');
});

test('cabin: the price crosses the line, and says so', async ({ page }) => {
  await page.goto('/');
  const cabin = await demo(page, 'stockpulse', '.cabin');
  await expect(cabin).not.toHaveAttribute('data-state', 'wait', { timeout: 15000 });
  test.skip((await cabin.getAttribute('data-state')) === 'still', 'Needs WebGL 2');
  await expect(cabin.locator('.cabin-says')).toHaveText('The price has not crossed your line yet.');
  await cabin.getByRole('slider', { name: 'Your line' }).fill('101');
  await cabin.getByRole('button', { name: 'Let the price run' }).click();
  await expect(cabin.locator('.cabin-says')).toContainText('the price went above your line', { timeout: 15000 });
  await cabin.getByRole('button', { name: 'Pause' }).click();
  await cabin.getByRole('radio', { name: '1984' }).check();
  await expect(cabin).toHaveAttribute('data-state', 'ready');
});

test('cabin: without WebGL it shows one finished frame', async ({ page }) => {
  await page.addInitScript(() => delete (window as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext);
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : get.call(this, kind as '2d', ...(rest as [])); } as typeof get;
  });
  await page.goto('/');
  const cabin = await demo(page, 'stockpulse', '.cabin');
  await expect(cabin).toHaveAttribute('data-state', 'still');
  await expect(cabin.getByRole('img')).toBeVisible();
  await expect(cabin.locator('.cabin-says')).toContainText('one finished frame');
});

test('builder: blocks can be added, moved and removed by button', async ({ page }) => {
  await page.goto('/');
  const builder = await demo(page, 'contrata', '.builder');
  await builder.getByRole('button', { name: 'Text', exact: true }).click();
  await builder.getByRole('button', { name: 'Move up: How it works' }).click();
  await expect(builder.locator('.block').nth(2)).toHaveAttribute('data-kind', 'text');
  await builder.getByRole('button', { name: 'Remove: How it works' }).click();
  await expect(builder.locator('.block')).toHaveCount(3);
});

test('market: a request goes from the flyer to the inbox', async ({ page }) => {
  await page.goto('/');
  const market = await demo(page, 'contrata', '.market');
  await market.getByRole('searchbox').fill('painting');
  await expect(market.locator('.flyer')).toHaveCount(1);
  await market.getByRole('button', { name: 'Take a tab from Altagracia Núñez' }).click();
  await market.getByRole('button', { name: 'Send request' }).click();
  await expect(market.getByRole('alert')).toContainText('Write your name');
  await market.getByLabel('Your name').fill('Carmen');
  await market.getByLabel('What needs doing').fill('Two bedrooms');
  await market.getByRole('button', { name: 'Send request' }).click();
  await expect(market.locator('.inbox li')).toHaveCount(2);
  await market.getByRole('radio', { name: 'Hired' }).check();
  await expect(market.locator('.inbox pre')).toContainText('"client": "Carmen"');
  await expect(market.locator('.inbox pre')).toContainText('"status": "hired"');
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`contact: the link lands on the finished section, motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/');
    await page.waitForSelector('html.gl, html:not(.has-gl)');
    await page.getByRole('link', { name: 'Get in touch' }).click();
    await expect(page.locator('.finale h2')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.finale .channel-main > a')).toBeInViewport({ ratio: 1 });
  });
}

const corner = (page: Page) => page.getByRole('button', { name: 'Open the menu' });
const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' });
const ready = async (page: Page, path = '/') => {
  await page.goto(path);
  await page.waitForSelector('html.gl, html:not(.has-gl)');
};
const headingOf = (page: Page, slug: string) => page.locator(`#${slug} h2`).first();

test('corner RG: it fills as cases go by, and says where the reader is', async ({ page }) => {
  await ready(page);
  const dock = page.locator('.dock');
  await expect(dock).toBeInViewport({ ratio: 1 });
  await expect(dock).toHaveAccessibleName('Open the menu: Menu');
  await expect(dock.locator('[data-collected]')).toHaveCount(0);
  const colors = await dock.locator('.dock-piece').evaluateAll((pieces) => pieces.map((piece) => getComputedStyle(piece).getPropertyValue('--piece')));
  expect(new Set(colors).size).toBe(17);

  await page.locator('#alayacare').evaluate((section) => section.scrollIntoView({ behavior: 'instant' }));
  await expect(dock).toHaveAccessibleName('Open the menu: AlayaCare');
  await expect(dock.locator('[data-collected]')).toHaveCount(4);
  await expect(dock.locator('[data-here]')).toHaveAttribute('data-piece', 'stem');
  await expect(dock).toBeInViewport({ ratio: 1 });
  // It stands on the paper of the case being read, and on green everywhere else.
  await expect(dock).toHaveAttribute('data-on', 'alayacare');
  await page.locator('#career').evaluate((section) => section.scrollIntoView({ behavior: 'instant' }));
  await expect(dock).toHaveAttribute('data-on', 'contact');
});

test('menu: a name leads to its case, and the page is free again', async ({ page }) => {
  await ready(page);
  await corner(page).click();
  await expect(menu(page).getByRole('listitem').getByRole('link')).toHaveCount(21);
  for (const link of await menu(page).getByRole('listitem').getByRole('link').all()) await expect(link).toBeInViewport({ ratio: 1 });
  await menu(page).getByRole('link', { name: 'AlayaCare' }).click();
  await expect(menu(page)).toBeHidden();
  await expect(page).toHaveURL(/#alayacare$/);
  await expect(headingOf(page, 'alayacare')).toBeInViewport({ ratio: 1 });
  await expect(headingOf(page, 'alayacare')).toBeFocused();
  await expect(page.locator('html')).not.toHaveClass(/map-open/);

  await corner(page).click();
  await expect(menu(page).locator('[aria-current]')).toHaveAttribute('href', '#alayacare');
  await menu(page).getByRole('link', { name: 'Writing' }).click();
  await expect(menu(page)).toBeHidden();
  await expect(page.locator('#writing-title')).toBeInViewport({ ratio: 1 });

  await page.goBack();
  await expect(headingOf(page, 'alayacare')).toBeInViewport({ ratio: 1 });
});

test('menu: a piece of the RG leads to its case', async ({ page }) => {
  await ready(page);
  await corner(page).click();
  const stage = page.locator('.map-stage');
  await expect(stage).toBeVisible();
  await page.waitForTimeout(2200);
  // The stem is the lower left of the R, with a GPU and without one.
  const box = (await stage.boundingBox())!;
  const unit = Math.min(box.width / (RG_SIZE[0] * 1.13 + 170), box.height / (RG_SIZE[1] * 1.13 + 130));
  await page.mouse.click(box.x + box.width / 2 - 434 * unit, box.y + box.height / 2 + 200 * unit);
  await expect(menu(page)).toBeHidden();
  await expect(page).toHaveURL(/#alayacare$/);
  await expect(headingOf(page, 'alayacare')).toBeInViewport({ ratio: 1 });
});

test('corner RG: it is there from the first frame', async ({ page }) => {
  await page.addInitScript(() => {
    const toggle = Element.prototype.toggleAttribute;
    Element.prototype.toggleAttribute = function (name, force) {
      if (name === 'data-away' && force) document.documentElement.dataset['wasAway'] = 'true';
      return toggle.call(this, name, force);
    };
  });
  await ready(page);
  await page.waitForTimeout(800);
  await expect(page.locator('html')).not.toHaveAttribute('data-was-away');
});

test('menu: it works from the keyboard, and Escape gives the page back', async ({ page }) => {
  await ready(page);
  await corner(page).focus();
  await page.keyboard.press('Enter');
  const links = menu(page).getByRole('link');
  await expect(menu(page).locator('a[href="#top"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(links.filter({ hasText: 'Writing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
  await expect(corner(page)).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);

  await page.keyboard.press('Enter');
  await links.filter({ hasText: 'AlayaCare' }).focus();
  await expect(menu(page).locator('.map-cases [data-active]')).toHaveAttribute('href', '#alayacare');
  await expect(menu(page)).toHaveAttribute('data-on', 'alayacare');
  await page.keyboard.press('Enter');
  await expect(menu(page)).toBeHidden();
  await expect(headingOf(page, 'alayacare')).toBeInViewport({ ratio: 1 });
});

for (const [name, scene] of [['with less motion', true], ['without WebGL', false]] as const) {
  test(`menu: complete and accessible ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (!scene) await page.addInitScript(() => delete (window as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext);
    await ready(page, '/es/');
    await page.getByRole('button', { name: 'Abrir el menú' }).click();
    const dialog = page.getByRole('dialog', { name: 'Menú' });
    await expect(dialog.getByRole('link', { name: 'Credicomer' })).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Cerrar' })).toBeInViewport({ ratio: 1 });
    expect(await dialog.evaluate((element) => element.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    const axe = new AxeBuilder({ page }).include('.map');
    if (await page.locator('html.gl').count()) axe.disableRules('color-contrast');
    expect((await axe.analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
    if (!scene) {
      // Every case brings its own paper, and all the names stay readable on it.
      await dialog.evaluate((element) => element.append(Object.assign(document.createElement('style'), { textContent: '.map, .map * { transition: none !important; }' })));
      await page.keyboard.press('ArrowDown');
      for (const { slug } of cases) {
        await dialog.locator(`a[href="#${slug}"]`).focus();
        await expect(dialog).toHaveAttribute('data-on', slug);
        const [ground, ...inks] = await dialog.evaluate((element) => {
          const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
          const hex = (color: string) => {
            pen.fillStyle = color;
            pen.fillRect(0, 0, 1, 1);
            return `#${[...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
          };
          const words = [...element.querySelectorAll('a')].map((word) => getComputedStyle(word).color);
          return [getComputedStyle(element).backgroundColor, ...new Set(words)].map(hex);
        });
        for (const ink of inks) expect(contrast(ground!, ink), `${ink} on ${slug}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    await dialog.getByRole('button', { name: 'Cerrar' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Abrir el menú' }).click();
    await dialog.getByRole('link', { name: 'Escríbeme' }).click();
    await expect(page.locator('#contact h2')).toBeInViewport({ ratio: 1 });
  });
}

test('menu: opened before the scene arrives, it takes the scene in', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/stage\.[^/]*js/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/');
  await corner(page).click();
  await expect(menu(page)).toBeVisible();
  release();
  await page.waitForSelector('html.gl, html:not(.has-gl)');
  test.skip((await page.locator('html.gl').count()) === 0, 'Needs a GPU');
  await expect(page.locator('html')).toHaveClass(/map-open/);
  await menu(page).getByRole('button', { name: 'Close' }).click();
  await expect(menu(page)).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/map-open/);
});

test('both RG: the pieces stay apart, however the letters are turned', async ({ page }) => {
  const outlines = await page.evaluate((parts) => parts.map(({ path, apart }) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    element.setAttribute('d', path);
    const step = element.getTotalLength() / 120;
    return Array.from({ length: 120 }, (_, i) => element.getPointAtLength(i * step)).map(({ x, y }) => [x + apart[0], y + apart[1]] as const);
  }), PARTS);
  const turns = [DOCK_TURN, ...[-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [RG_TURN[0] + y * RG_LEAN[0], RG_TURN[1] + x * RG_LEAN[1], RG_TURN[2]] as const))];
  for (const turn of turns) {
    const rotation = new Euler(...turn);
    const seen = outlines.map((outline) => outline.map(([x, y]) => new Vector3(x, -y, 0).applyEuler(rotation)));
    // From the front, the side of a piece covers whatever lies between its front and its back.
    const back = new Vector3(0, 0, DEPTH).applyEuler(rotation).setZ(0);
    seen.forEach((one, i) => seen.slice(i + 1).forEach((other, j) => {
      let gap = Infinity;
      for (const a of one) for (const b of other) {
        const between = a.clone().sub(b).setZ(0);
        gap = Math.min(gap, between.addScaledVector(back, -Math.max(-1, Math.min(1, between.dot(back) / back.lengthSq()))).length());
      }
      expect(gap, `${PARTS[i]!.id} and ${PARTS[i + 1 + j]!.id} at ${turn}`).toBeGreaterThan(8);
    }));
  }
});

for (const path of ['/', '/work/carbonweb/']) test(`case glass: the kaleidoscope moves with the cursor and stops with it on ${path}`, async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'A finger does not hover');
  await page.goto(path);
  await page.waitForSelector('html.gl, html:not(.has-gl)');
  test.skip((await page.locator('html.gl').count()) === 0, 'Needs a GPU');
  await page.locator('#carbonweb [data-slot]').evaluate((slot) => slot.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(1500);
  const clip = (await page.locator('#carbonweb [data-slot]').boundingBox())!;
  const [x, y] = [clip.x + clip.width / 2, clip.y + clip.height / 2];
  const look = async (move: number) => {
    await page.mouse.move(x + move, y, { steps: 4 });
    await page.waitForTimeout(2500);
    return page.screenshot({ clip });
  };
  const middle = await look(0);
  expect((await look(25)).equals(middle)).toBe(false);
  const left = await look(-25);
  await page.waitForTimeout(1000);
  expect((await page.screenshot({ clip })).equals(left)).toBe(true);
});

test('home: nothing is wider than the narrowest phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Only a phone is this narrow');
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/', '/es/']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
  }
});

test('phone bars: the page behind them takes the paper on show', async ({ page }, info) => {
  const behind = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const paper = (selector: string) => page.evaluate((found) => {
    const probe = document.createElement('i');
    probe.style.color = getComputedStyle(document.querySelector(found)!).getPropertyValue('--ground');
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, selector);
  await page.goto('/work/doble/');
  expect(await behind()).toBe(await paper('#doble'));
  await page.goto('/');
  await page.waitForSelector('html.gl, html:not(.has-gl)');
  test.skip((await page.locator('html.gl').count()) === 0, 'Needs a GPU');
  // What the canvas covers and what the scene draws are the same size, or every piece would be stretched.
  const [covered, drawn] = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-scene]')!;
    return [canvas.clientWidth / canvas.clientHeight, canvas.width / canvas.height];
  });
  expect(drawn).toBeCloseTo(covered!, 2);
  // One pixel short, as a link can leave it.
  await page.evaluate(() => scrollTo({ top: Math.round(scrollY + document.querySelector('#credicomer')!.getBoundingClientRect().top) - 1, behavior: 'instant' }));
  await expect.poll(behind).toBe(await paper('#credicomer'));
  // Past the last of the sections too.
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  const last = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-section]')].findLast((section) => section.getBoundingClientRect().top < 2)!.dataset['section']!);
  await expect.poll(behind).toBe(await paper(`[data-section="${last}"]`));
  if (info.project.name === 'phone') await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('case page: everything keeps its width on a phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Only a phone has one column');
  for (const item of cases) {
    const { slug } = item;
    await page.goto(localPath(pathOf(item), 'en'));
    const { narrow, wraps } = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll('.case > :is(.case-copy, .chapter, .case-note, .decision, .quotes), .decision > :is(ul, dl)')];
      const top = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      return {
        narrow: blocks.filter((block) => block.getClientRects().length && block.getBoundingClientRect().width < innerWidth * 0.8).map((block) => block.className || block.tagName),
        wraps: top('.hero-bar nav').top < top('.brand').bottom || top('.hero-bar > .button').top >= top('.brand').bottom,
      };
    });
    expect(narrow, slug).toEqual([]);
    expect(wraps, slug).toBe(false);
  }
});

test('large RG: a piece brings the paper of its case, and the words stay readable', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'A finger does not hover');
  await page.goto('/');
  await page.waitForSelector('html.gl, html:not(.has-gl)');
  test.skip((await page.locator('html.gl').count()) === 0, 'Needs a GPU');
  await page.getByRole('link', { name: 'Get in touch' }).click();
  await expect(page.locator('.dock')).toBeHidden();
  await page.waitForTimeout(2500);
  const title = page.locator('#contact h2');
  await expect(title).toHaveAttribute('data-on', 'contact');
  const green = await title.evaluate((element) => getComputedStyle(element).color);
  const box = (await page.locator('[data-stage="finale"]').boundingBox())!;
  const unit = Math.min(box.width / (RG_SIZE[0] + 58), box.height / (RG_SIZE[1] + 68));
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  // The arc on top of the R is Moonrate, on pale paper.
  await page.mouse.move(x - 205 * unit, y - 225 * unit, { steps: 4 });
  await expect(title).toHaveAttribute('data-on', 'moonrate');
  await expect(title).not.toHaveCSS('color', green);
  await page.mouse.move(box.x + 4, box.y + 4);
  await expect(title).toHaveAttribute('data-on', 'contact');
  await expect(title).toHaveCSS('color', green);
});

test('large RG: clicking a piece leads to its case', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('html.gl, html:not(.has-gl)');
  test.skip((await page.locator('html.gl').count()) === 0, 'Needs a GPU');
  await page.getByRole('link', { name: 'Get in touch' }).click();
  await expect(page.locator('.dock')).toBeHidden();
  await page.waitForTimeout(2500);
  // The stem is the lower left of the R.
  const box = (await page.locator('[data-stage="finale"]').boundingBox())!;
  const unit = Math.min(box.width / (RG_SIZE[0] + 58), box.height / (RG_SIZE[1] + 68));
  await page.mouse.click(box.x + box.width / 2 - 372 * unit, box.y + box.height / 2 + 180 * unit);
  await expect(page).toHaveURL(/#alayacare$/);
  await expect(page.locator('#alayacare h2')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.dock')).toBeVisible();
});

test('a large screen can be read from a distance', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'Only for large screens');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height, least] of [[1920, 1000, 18], [2560, 1300, 22], [3440, 1300, 22]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/es/');
    await expect(page.locator('.cm-content')).toBeVisible();
    // The card is a drawing that scales as a whole, and the email is zoomed: neither tells its real size here.
    const small = await page.evaluate((least) => {
      const found = new Set<string>();
      const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const parent = texts.currentNode.parentElement!;
        if (!texts.currentNode.textContent!.trim() || parent.closest('svg, script, style, noscript, .sr-only, .card-face, .mail-view') || !parent.checkVisibility()) continue;
        if (parseFloat(getComputedStyle(parent).fontSize) < least) found.add(`${parent.tagName}.${parent.className}: ${texts.currentNode.textContent!.trim().slice(0, 30)}`);
      }
      return [...found];
    }, least);
    expect(small, `${width} by ${height}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    expect(await page.locator('.finale .sign').evaluate((line) => line.getClientRects().length && line.clientHeight / parseFloat(getComputedStyle(line).lineHeight))).toBeLessThan(1.5);
  }
});

/** Every address that search engines are told about. */
async function published(request: APIRequestContext) {
  const map = await (await request.get('/sitemap-0.xml')).text();
  return [...map.matchAll(/<loc>https:\/\/ryarturogi\.github\.io([^<]*)/g)].map(([, path]) => path!);
}

test('search: every page says what it is, once, and points at its translation', async ({ page, request }) => {
  const paths = await published(request);
  // The home page, the page about Ricardo and the seventeen cases in two languages, and the ten editions in one.
  expect(paths).toHaveLength((1 + 1 + 17) * 2 + 10);
  const seen = { title: new Set<string>(), description: new Set<string>() };
  await page.goto('/about/');
  const pages = await page.evaluate((all) => Promise.all(all.map(async (path) => {
    const doc = new DOMParser().parseFromString(await (await fetch(path)).text(), 'text/html');
    const meta = (name: string) => doc.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute('content') ?? '';
    return {
      path,
      title: doc.title,
      description: meta('description'),
      image: new URL(meta('og:image')).pathname,
      headings: doc.querySelectorAll('h1').length,
      lang: doc.documentElement.lang,
      canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
      others: [...doc.querySelectorAll('link[hreflang]')].map((link) => new URL(link.getAttribute('href')!).pathname),
      graph: JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!)['@graph'] as Record<string, unknown>[],
      links: [...doc.querySelectorAll('a[href^="/"], a[href^="#"]')].map((link) => new URL(link.getAttribute('href')!, location.origin + path)).map(({ pathname, hash }) => pathname + hash),
    };
  })), paths);
  for (const { path, title, description, headings, lang, canonical, others, graph } of pages) {
    expect(headings, path).toBe(1);
    expect(lang, path).toBe(path.startsWith('/es/') ? 'es' : 'en');
    expect(canonical).toBe(`https://ryarturogi.github.io${path}`);
    expect(description.length, path).toBeGreaterThan(60);
    expect(description.length, path).toBeLessThan(200);
    if (!path.startsWith('/writing/')) {
      const english = path.replace(/^\/es/, '');
      expect(others, path).toEqual([english, `/es${english}`, english]);
    }
    // Every page names the same person, and its own facts are there to be read.
    expect(graph.find((node) => node['@type'] === 'Person'), path).toMatchObject({ '@id': 'https://ryarturogi.github.io/#person', name: 'Ricardo Guillen' });
    for (const node of graph) for (const id of JSON.stringify(node).matchAll(/"@id":"([^"]+)"/g)) expect(graph.some((other) => other['@id'] === id[1]), `${path} ${id[1]}`).toBe(true);
    seen.title.add(title);
    seen.description.add(description);
  }
  expect(seen.title.size).toBe(paths.length);
  expect(seen.description.size).toBe(paths.length);
  for (const image of new Set(pages.map((one) => one.image))) expect((await request.get(image)).status(), image).toBe(200);

  // No link inside the site is broken, and those with a place on the page find it.
  const ids = new Map<string, string>();
  for (const link of new Set(pages.flatMap((one) => one.links))) {
    const [path, hash] = link.split('#') as [string, string?];
    if (!ids.has(path)) {
      const answer = await request.get(path);
      expect(answer.status(), link).toBe(200);
      ids.set(path, answer.headers()['content-type']?.includes('html') ? await answer.text() : '');
    }
    if (hash) expect(ids.get(path), link).toContain(`id="${hash}"`);
  }
});

test('search: the text files name every case and edition', async ({ request }) => {
  const [llms, feed] = await Promise.all(['/llms.txt', '/rss.xml'].map(async (path) => (await request.get(path)).text()));
  for (const item of cases) expect(llms).toContain(`(https://ryarturogi.github.io${pathOf(item)})`);
  expect(feed!.match(/<item>/g)).toHaveLength(10);
  expect((await (await request.get('/ryarturogi-github-io-indexnow.txt')).text()).trim()).toBe('ryarturogi-github-io-indexnow');
});

for (const [index, item] of cases.entries()) {
  const lang = index % 2 ? 'es' : 'en';
  test(`case page: ${item.slug} stands on its own`, async ({ page }) => {
    await page.goto(localPath(pathOf(item), lang));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(casePages[item.slug].name[lang]);
    await expect(page.locator('.case')).toHaveCount(1);
    await expect(page.locator('.page-more a')).toHaveCount(4);
    // Its demos come to life as they do on the home page.
    for (const island of await page.locator('astro-island').all()) {
      await island.scrollIntoViewIfNeeded();
      await expect(island).not.toHaveAttribute('ssr', /.*/);
    }
    // The canvas paints the ground, which axe can't see. Without it, the CSS paints the same colors.
    await page.waitForSelector('html.gl, html:not(.has-gl)');
    await page.evaluate(() => document.documentElement.classList.remove('gl'));
    // A button that turns on fades from one readable pair of colors to another, and axe could measure it halfway.
    await expect(page.locator('.cabin[data-state="wait"]')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter((one) => one instanceof CSSTransition).length)).toBe(0);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test('about: the answers can be read, and lead to the cases', async ({ page }) => {
  for (const lang of ['en', 'es'] as const) {
    await page.goto(localPath('/about/', lang));
    await expect(page.locator('.about h2')).toHaveCount(8);
    for (const item of cases) await expect(page.locator(`.about a[href="${localPath(pathOf(item), lang)}"]`)).toHaveCount(1);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('home: each case links to its own page', async ({ page }) => {
  await page.goto('/es/');
  for (const item of cases) await expect(page.locator(`#${item.slug} .case-note a`)).toHaveAttribute('href', localPath(pathOf(item), 'es'));
});
