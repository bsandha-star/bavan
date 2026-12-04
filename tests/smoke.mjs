// Browser smoke test for the Huddle marketing site (Playwright + Chromium, no network).
//
//   cd tests && npm ci && npx playwright install chromium && node smoke.mjs
//   Cloud sessions (browser download blocked): PW_CHROMIUM=/opt/pw-browsers/chromium node smoke.mjs
//
// Serves site/ from a local server, then for every page at desktop (1366x900, light theme) and
// phone (412x915, dark theme): no console errors, no uncaught exceptions, no broken local files,
// no sideways scrolling on the phone. Requests to other hosts (Google Fonts) are answered with an
// empty response, so the test never touches the internet.
// On index.html it also checks the eight products (each says who it is for) and the Crew pilots, the film dialog, every product address (#product/<name>),
// and that the old site's section links open the closest section. The site loads nothing from other hosts.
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
  // a video the browser stops loading because the visitor moved on (a product page opened, the film closed) is cut off on purpose: not a failure
  page.on('requestfailed', (r) => { if (r.url().startsWith('mailto:')) return; if (/\.mp4$/.test(r.url()) && r.failure()?.errorText === 'net::ERR_ABORTED') return; log.errors.push(`failed: ${r.url()} ${r.failure()?.errorText}`); });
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
        // Home: the platform lists eight products, each saying who it is for; the outcomes and the questions are drawn, and nothing leaves the site.
        check((await page.locator('#products a.prod').count()) === 8, `${where}: the platform should list eight products`);
        const noWho = await page.locator('#products a.prod').evaluateAll((as) => as.filter((a) => !/^For \S/.test(a.querySelector('.who')?.textContent.trim() || '')).map((a) => a.getAttribute('href')));
        check(noWho.length === 0, `${where}: products without a "For ..." audience line: ${noWho.join(', ')}`);
        check((await page.locator('.measureList .metric').count()) === 4, `${where}: the outcomes should list four measures`);
        check(await page.locator('#questions details').count() >= 4, `${where}: the practice questions are missing`);
        check((await page.locator('a.signin').first().getAttribute('href')) === 'https://app.huddle.dental', `${where}: the team sign-in does not point at the Huddle app`);
        check(!(await page.content()).includes('demoForm'), `${where}: the old demo form is back`);
        // The Crew pilots: Tally by default, Penny on request, each three steps, and the replay button steps through them.
        const crew = page.locator('#crew');
        await crew.scrollIntoViewIfNeeded();
        check(/Tally/.test(await page.locator('#agentTitle').textContent()), `${where}: the Tally pilot should show first`);
        await page.locator('#agents button', { hasText: 'Penny' }).click();
        check(/Penny/.test(await page.locator('#agentTitle').textContent()), `${where}: the Penny pilot did not open`);
        await page.locator('#replay').click();
        check(/Step 2 of 3/.test(await page.locator('#runSteps').textContent()), `${where}: the replay button does not move to step 2`);
        check(/Illustrative run/.test(await crew.textContent()), `${where}: the Crew run is not labeled illustrative`);
        // The film opens in a dialog with captions and closes again.
        await page.locator('[data-film]').first().click();
        check(await page.locator('#film').evaluate((d) => d.open), `${where}: the film dialog did not open`);
        check((await page.locator('#film track[kind="captions"]').count()) === 1, `${where}: the film has no captions track`);
        await page.locator('#closeFilm').click();
        check(!(await page.locator('#film').evaluate((d) => d.open)), `${where}: the film dialog did not close`);
        // Every product page opens from its address, shows its sign-in and its three workflow steps, and back returns home.
        for (const key of ['workspace', 'voice', 'callscore', 'rcm', 'hr', 'finance', 'pulse', 'crew']) {
          await page.goto(`${BASE}/index.html#product/${key}`);
          await page.waitForSelector('#productPage:not([hidden]) h1', { timeout: 5000 }).catch(() => {});
          check(await page.locator('#productPage:not([hidden]) h1').count() === 1, `${where}: product page ${key} did not open`);
          check((await page.locator('#productPage a.signin').count()) === 1, `${where}: product page ${key} has no team sign-in`);
          check((await page.locator('#productPage .scenarioChoices button').count()) === 3, `${where}: product page ${key} should offer three workflow steps`);
          if (view.name === 'phone') {
            const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            check(wide <= 1, `${where}: product page ${key} is ${wide}px wider than the phone screen`);
          }
          check(/^Huddle .+ · For \S/.test((await page.locator('#productPage .productHero .kicker').textContent()).trim()), `${where}: product page ${key} does not say who it is for`);
          if (key === 'rcm') {
            // RCM has no clip yet: its workflow shows an illustrative sample-data card (.clipStill), and nothing tries to load a missing rcm.mp4.
            check((await page.locator('#productPage video').count()) === 0, `${where}: product page rcm shows a video although it has no clip`);
            check((await page.locator('#productPage .feature .clipStill').count()) === 1, `${where}: product page rcm shows no illustrative example in place of its clip`);
            check(/sample data/i.test(await page.locator('#productPage .feature .clipStill').textContent()), `${where}: the rcm example is not labeled as sample data`);
          } else {
            check((await page.locator('#workflowMotion').getAttribute('src')) === `assets/${key}.mp4`, `${where}: product page ${key} does not play its own clip`);
            // Only Crew carries the front-desk film (owner, 4 Dec 2026): one video with controls, its own file, and the page does not scroll sideways.
            check((await page.locator('#productPage video').count()) === (key === 'crew' ? 2 : 1), `${where}: product page ${key} shows the wrong number of videos`);
            if (key === 'crew') {
              check((await page.locator('#crewFilm').getAttribute('src')) === 'assets/crew-front-desk.mp4', `${where}: the Crew film is not the front-desk video`);
              check(await page.locator('#crewFilm').evaluate((v) => v.controls), `${where}: the Crew film has no controls`);
            }
          }
          if (key === 'pulse') {
            // Pulse lists what it reads from the other apps, each marked live or planned (only Finance is live today).
            const feeds = await page.locator('#productPage .feeds li').evaluateAll((ls) => ls.map((l) => ({ app: l.querySelector('b')?.textContent.trim(), state: l.querySelector('.state')?.textContent.trim() })));
            check(feeds.length >= 5 && feeds.every((f) => f.state === 'Live' || f.state === 'Planned'), `${where}: Pulse should list what it reads, each marked Live or Planned: ${JSON.stringify(feeds)}`);
            check(feeds.filter((f) => f.state === 'Live').map((f) => f.app).join() === 'Finance', `${where}: only Finance should be marked live in Pulse's list`);
          }
        }
        await page.goBack();
        await page.waitForTimeout(200);
        // Links from the old site open the closest section.
        for (const [old, want] of [['pricing', 'questions'], ['contact', 'questions'], ['products', 'platform'], ['security', 'questions']]) {
          await page.goto(`${BASE}/index.html#${old}`);
          await page.waitForTimeout(150);
          check(new URL(page.url()).hash === '#' + want, `${where}: the old link #${old} should open #${want}, got ${new URL(page.url()).hash}`);
        }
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
