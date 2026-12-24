import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { contrast, DEFAULT_FROM, makePalette } from '../src/live/palette';

/** Demos hydrate when they scroll into view; act only once React is attached. */
async function demo(page: Page, slug: string) {
  const plate = page.locator(`#${slug} .plate`);
  await plate.scrollIntoViewIfNeeded();
  await expect(plate.locator('astro-island[ssr]')).toHaveCount(0);
  return plate;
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
  await expect(page.locator('.case')).toHaveCount(4);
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
  await expect(page.locator('[data-card] .title')).toHaveText('Product / AI Engineer', { timeout: 12000 });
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

test('workbench: props drive the component and its markup', async ({ page }) => {
  await page.goto('/');
  const plate = await demo(page, 'pcrecruiter');
  await plate.getByRole('radio', { name: 'compact' }).check();
  await plate.getByRole('button', { name: 'Shortlist' }).click();
  await expect(plate.locator('.bench-code')).toContainText('size="compact"');
  await expect(plate.locator('.bench-code')).toContainText('state="selected"');
});

test('transfer: bad amounts stop, and the money moves once', async ({ page }) => {
  await page.goto('/');
  const plate = await demo(page, 'credicomer');
  const amount = plate.getByLabel('Amount');
  for (const [value, message] of [['0', 'above zero'], ['9999', 'more than this account'], ['abc', 'above zero']] as const) {
    await amount.fill(value);
    await plate.getByRole('button', { name: 'Review transfer' }).click();
    await expect(plate.getByRole('alert')).toContainText(message);
  }
  await amount.fill('100.10');
  await plate.getByRole('button', { name: 'Review transfer' }).click();
  const hold = plate.getByRole('button', { name: 'Hold to send' });
  await hold.click();
  await expect(plate.getByText('Keep holding')).toBeVisible();
  await hold.focus();
  await page.keyboard.down('Enter');
  await expect(plate.getByRole('heading', { name: 'Sent' })).toBeVisible();
  await page.keyboard.up('Enter');
  await expect(plate).toContainText('$1,742.40');
});

test('conversation: messages queue offline and leave in order', async ({ page }) => {
  await page.goto('/');
  const plate = await demo(page, 'alayacare');
  await plate.locator('.switch').click();
  await plate.getByRole('button', { name: 'He slept well last night.' }).click();
  await plate.getByLabel('Write to the care team').fill('Second message');
  await plate.getByRole('button', { name: 'Send' }).click();
  await expect(plate.getByText('2 waiting')).toBeVisible();
  await plate.locator('.switch').click();
  const mine = plate.locator('.chat-log li[data-mine="true"]');
  await expect(mine.nth(1)).toHaveAttribute('data-status', 'delivered');
  await expect(mine.nth(2)).not.toHaveAttribute('data-status', 'delivered', { timeout: 200 });
  await expect(mine.nth(2)).toHaveAttribute('data-status', 'delivered');
});

test('builder: blocks can be added, moved and removed by button', async ({ page }) => {
  await page.goto('/');
  const plate = await demo(page, 'contrata');
  await plate.getByRole('button', { name: 'Text', exact: true }).click();
  await plate.getByRole('button', { name: 'Move up: How it works' }).click();
  await expect(plate.locator('.block').nth(2)).toHaveAttribute('data-kind', 'text');
  await plate.getByRole('button', { name: 'Remove: How it works' }).click();
  await expect(plate.locator('.block')).toHaveCount(3);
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

test('corner R: it fills as cases go by, and each piece leads to its case', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('html.gl, html:not(.has-gl)');
  const dock = page.getByRole('navigation', { name: 'Case studies' });
  await expect(dock).toBeInViewport({ ratio: 1 });
  await expect(dock.locator('[data-collected]')).toHaveCount(0);

  await dock.getByRole('link', { name: '3. AlayaCare' }).click();
  await expect(page).toHaveURL(/#alayacare$/);
  await expect(page.locator('#alayacare h2')).toBeInViewport({ ratio: 1 });
  await expect(dock.locator('[data-collected]')).toHaveCount(2);
  await expect(dock.locator('[aria-current]')).toHaveAttribute('data-piece', 'stem');
  await expect(dock).toBeInViewport({ ratio: 1 });

  await dock.getByRole('link', { name: '1. PCRecruiter' }).press('Enter');
  await expect(page.locator('#pcrecruiter h2')).toBeInViewport({ ratio: 1 });
  await expect(dock.locator('[data-collected]')).toHaveCount(0);
});

test('large R: clicking a piece leads to its case', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('html.gl, html:not(.has-gl)');
  test.skip((await page.locator('html.gl').count()) === 0, 'Needs a GPU');
  await page.getByRole('link', { name: 'Get in touch' }).click();
  await expect(page.locator('.dock')).toBeHidden();
  await page.waitForTimeout(2500);
  // The stem is the lower left of the R.
  const box = (await page.locator('[data-stage="finale"]').boundingBox())!;
  const unit = Math.min(box.width / 430, box.height / 580);
  await page.mouse.click(box.x + box.width / 2 - 135 * unit, box.y + box.height / 2 + 160 * unit);
  await expect(page).toHaveURL(/#alayacare$/);
  await expect(page.locator('#alayacare h2')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.dock')).toBeVisible();
});
