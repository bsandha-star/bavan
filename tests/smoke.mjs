// Browser smoke test for the Huddle marketing site (Playwright + Chromium, no network).
//
//   cd tests && npm ci && npx playwright install chromium && node smoke.mjs
//   Cloud sessions (browser download blocked): PW_CHROMIUM=/opt/pw-browsers/chromium node smoke.mjs
//
// Serves site/ from a local server, then for every page at desktop (1366x900, light theme) and
// phone (412x915, dark theme): no console errors, no uncaught exceptions, no broken local files,
// no sideways scrolling on the phone. Requests to other hosts (Google Fonts) are answered with an
// empty response, so the test never touches the internet.
// On index.html it also checks the suite map (8 apps, each tile -> its section), the logo file, the mobile menu, the "Work this queue" demo and that the demo form
// never claims a send: with no endpoint wired up it says nothing was sent and only hands the request to the
// visitor's e-mail app (one mailto: to admin@huddle.dental); it never POSTs or fetches anything.
import { createServer } from 'node:http';
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain', '.woff2': 'font/woff2' };
const VIEWS = [
  { name: 'desktop', viewport: { width: 1366, height: 900 }, colorScheme: 'light' },
  { name: 'phone', viewport: { width: 412, height: 915 }, colorScheme: 'dark', isMobile: true, hasTouch: true },
];

async function fileFor(urlPath) {
  let p;
  try { p = normalize(join(SITE, decodeURIComponent(urlPath.split('?')[0]))); } catch { return null; }
  if (p !== SITE && !p.startsWith(SITE + sep)) return null;
  for (const c of [p, join(p, 'index.html'), p + '.html']) {
    try { if ((await stat(c)).isFile()) return c; } catch {}
  }
  return null;
}

const server = createServer(async (req, res) => {
  try {
    const f = await fileFor(req.url);
    if (!f) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' });
    res.end(await readFile(f));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const pages = (await readdir(SITE, { recursive: true })).filter((f) => f.endsWith('.html')).map((f) => f.split(sep).join('/')).sort();
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM || undefined,
  args: process.env.PW_CHROMIUM ? ['--no-sandbox'] : [],
});

const failures = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) failures.push(msg); };

async function openPage(view, file) {
  const context = await browser.newContext({ viewport: view.viewport, colorScheme: view.colorScheme, isMobile: !!view.isMobile, hasTouch: !!view.hasTouch, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const log = { errors: [], external: [], posts: [], all: [] };
  await context.route((url) => !url.href.startsWith(BASE), (route) => {
    log.external.push(route.request().url());
    const type = route.request().resourceType() === 'stylesheet' ? 'text/css' : 'text/plain';
    return route.fulfill({ status: 200, contentType: type, body: '' });
  });
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => log.errors.push(`exception: ${e.message}`));
  page.on('request', (r) => { log.all.push(`${r.method()} ${r.url()}`); if (r.method() !== 'GET') log.posts.push(`${r.method()} ${r.url()}`); });
  page.on('response', (r) => { if (r.url().startsWith(BASE) && r.status() >= 400) log.errors.push(`HTTP ${r.status()} ${r.url().slice(BASE.length)}`); });
  // a mailto: hand-off to the e-mail app is aborted in a headless browser; that is the form working, not a failure
  page.on('requestfailed', (r) => { if (!r.url().startsWith('mailto:')) log.errors.push(`failed: ${r.url()} ${r.failure()?.errorText}`); });
  await page.goto(`${BASE}/${file}`, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { context, page, log };
}

try {
  for (const view of VIEWS) {
    for (const file of pages) {
      const where = `${file} @ ${view.name}`;
      const { context, page, log } = await openPage(view, file);
      check((await page.title()).trim().length > 0, `${where}: empty <title>`);
      if (view.name === 'phone') {
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        check(over <= 1, `${where}: page is ${over}px wider than the phone screen (sideways scrolling)`);
      }

      if (file === 'index.html') {
        // Mobile menu (phone) — opens, says so to screen readers, closes when a link is used.
        if (view.name === 'phone') {
          const btn = page.locator('#menuBtn');
          check(await btn.isVisible(), `${where}: menu button not visible`);
          await btn.click();
          check((await btn.getAttribute('aria-expanded')) === 'true', `${where}: menu button aria-expanded not true after opening`);
          check(await page.locator('#mobileMenu a').first().isVisible(), `${where}: mobile menu links not visible after opening`);
          await page.locator('#mobileMenu a').first().click();
          check((await page.locator('#mobileMenu').getAttribute('data-open')) === 'false', `${where}: mobile menu stays open after a link is used`);
        }

        // Suite map: one tile per app, each linking to a section on the page that names that app.
        const suite = await page.evaluate(() => [...document.querySelectorAll('#apps .suite__app')].map((a) => {
          const id = a.getAttribute('href').slice(1), sec = document.getElementById(id);
          return { id, name: a.querySelector('b')?.textContent.trim(), ok: !!sec && !!sec.querySelector('.app__name b') && sec.querySelector('.app__name b').textContent.trim() === a.querySelector('b')?.textContent.trim() };
        }));
        check(suite.length === 8, `${where}: suite map should list 8 apps, found ${suite.length}`);
        check(suite.every((s) => s.ok), `${where}: suite tiles without a matching app section: ${suite.filter((s) => !s.ok).map((s) => s.id).join(', ')}`);
        check(new Set(suite.map((s) => s.id)).size === suite.length, `${where}: suite map links the same section twice`);
        // The Huddle mark is one file: header and footer load it and it actually renders.
        const marks = await page.evaluate(() => [...document.querySelectorAll('.lockup img.hd-mark')].map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 })));
        check(marks.length >= 2 && marks.every((m) => m.src === 'assets/huddle-mark.svg' && m.ok), `${where}: header/footer logo missing or not loaded from assets/huddle-mark.svg`);

        // "Work this queue" demo works every item and ends in its "Done" state.
        const run = page.locator('#runQueue');
        await run.scrollIntoViewIfNeeded();
        await run.click();
        const finished = await page.waitForFunction(() => /^Done/.test(document.querySelector('#runLabel').textContent), null, { timeout: 10000 }).then(() => true, () => false);
        check(finished, `${where}: queue demo never reached its "Done" state`);
        check(await page.evaluate(() => [...document.querySelectorAll('#demoList li')].every((li) => li.matches('.done, .human'))), `${where}: queue demo left items unworked`);

        // Demo form: empty submit is refused; a filled submit never claims a send (no endpoint yet): it says so,
        // shows no thank-you state, and its only request is one mailto: to admin@huddle.dental.
        const form = page.locator('#demoForm');
        await form.scrollIntoViewIfNeeded();
        await form.locator('button[type="submit"]').click();
        check((await form.getAttribute('data-sent')) === 'false', `${where}: empty demo form was accepted`);
        check(await page.evaluate(() => document.activeElement && document.activeElement.id === 'f-first'), `${where}: empty submit does not move focus to the first missing field`);
        await form.locator('#f-first').fill('Test');
        await form.locator('#f-last').fill('Visitor 01');
        // A filled but malformed email is called out as invalid, not as "missing"; the other fields are no longer named.
        await form.locator('#f-email').fill('not-an-email');
        await form.locator('#f-org').fill('Sample Dental Group');
        await form.locator('button[type="submit"]').click();
        const badHelp = await page.locator('#formHelp').textContent();
        check((await form.getAttribute('data-sent')) === 'false', `${where}: demo form accepted a malformed email`);
        check(/not a valid/i.test(badHelp) && !/first name|last name|practice name/i.test(badHelp), `${where}: malformed email help should say it is not valid and name only that field, said: ${badHelp}`);
        await form.locator('#f-email').fill('test@example.com');
        check(/We reply within one business day/.test(await page.locator('#formHelp').textContent()), `${where}: help line did not return to its usual note once every field was fixed`);
        const before = log.all.length;
        await form.locator('button[type="submit"]').click();
        await page.waitForTimeout(1500); // long enough for a delayed fetch/beacon to show up
        check((await form.getAttribute('data-sent')) === 'false', `${where}: demo form claims it was sent, but no endpoint is wired up`);
        check(!(await form.locator('.ok').isVisible()), `${where}: thank-you message shown although nothing was sent`);
        check(/Nothing was sent yet/.test(await page.locator('#formHelp').textContent()), `${where}: demo form does not say that nothing was sent`);
        const after = log.all.slice(before);
        check(after.length === 1 && after[0].startsWith('GET mailto:admin@huddle.dental?'), `${where}: demo form should only hand one mailto: to admin@huddle.dental, saw: ${after.join(', ') || 'nothing'}`);
        check(new URL(page.url()).pathname === '/index.html', `${where}: demo form navigated away to ${page.url()}`);
      }

      check(log.errors.length === 0, `${where}: ${log.errors.join(' | ')}`);
      check(log.posts.length === 0, `${where}: unexpected non-GET requests: ${log.posts.join(', ')}`);
      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.log(`FAIL: ${failures.length} of ${checks} checks failed:`);
  for (const f of failures) console.log('  - ' + f);
  process.exit(1);
}
console.log(`OK: ${checks} checks passed on ${pages.length} pages x ${VIEWS.length} views (${pages.join(', ')})`);
