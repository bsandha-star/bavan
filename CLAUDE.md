# Huddle marketing website (huddle.dental)
Project tag: [OPS]
Work here follows the `/ship-it` flow without being asked (build → tests → browser check → `/pre-pr` → PR → merge when green → one report). Ask only for a real design choice or a step that can't be undone.

## What this is
- The public marketing site for Huddle, published at https://huddle.dental (GitHub Pages from the `gh-pages` branch;
  also reachable at https://bsandha-star.github.io/bavan/). Static HTML/CSS/JS in `site/`, no build step, no framework.
- Since 30 Nov 2026 the homepage is the owner-reviewed "Inside the practice" design (handoff `Huddle-Dental-Refined-Claude-Handoff`):
  seven product views (`#product/<name>`, drawn by `site/site.js`), a five-minute
  film with captions, product clips. 2 Dec 2026 (owner chose to port PR #12's ideas): RCM added as a product (no clip:
  `clip:false` + a `still` sample card), every product has a `who` line ("For ...") on its tile and page, and Pulse lists what
  it reads (`feeds`, each Live or Planned; only Finance is live). Keep `name:` first in each `apps` entry (check_site.py reads it). The copy says what is live and what is planned (appointment confirmations and automatic
  payroll are planned; RCM is in pilot; HR starts with homegrown time tracking): don't change those claims without the owner.
  The demo form, pricing, phone number, Security and Integrations sections were dropped on purpose (owner, 30 Nov 2026).
  `privacy.html` and `terms.html` are still placeholders (the page says so): the owner's lawyer supplies the text.
- Read `README.md` and `DEPLOY.md` first.
- **Where it is live (checked 30 Nov 2026):** https://huddle.dental is GitHub Pages (`Server: GitHub.com`), source branch `gh-pages`,
  custom domain `huddle.dental`, DNS in Cloudflare (the IIS server and Squarespace DNS in older docs are gone). `pages.yml` publishes
  `site/` to `gh-pages` on every push to `main`. `ADMI-Workspace/website/` holds an identical copy (keep them in step). The Green Valley ownership map that
  people use is https://app.huddle.dental/green-valley-map-r8q4.html (ADMI-Workspace `public/`); it stays public by the owner's decision — leave it.
- 12 Dec 2026 (owner): one product is in private development. Its section, page, clips and links were taken off the site; its
  old addresses (`#crew`, `#product/crew`) open `site/copilot/`, a locked, noindexed placeholder. Don't describe it on the site again
  without the owner.
- The brand is the Huddle brand kit v1 (flat terracotta `#D26440` tile, ink `#181F1C`, paper `#FCF9F4`): `site/assets/mark.svg` and
  `brand.svg` are the kit's artwork, verbatim. Don't redraw or recolour them.

## This repo is PUBLIC
- Everything committed here is world-readable, and everything in `site/` is published on huddle.dental.
- Never commit business data, real staff/patient/customer names, figures, internal app URLs or screenshots, emails,
  keys or tokens. Examples on the page use made-up names (Lakeside Dental, Dr. Lopez, 555-01xx numbers).
- Copy from the internal Huddle apps (ADMI-Workspace, hr-huddle, practice-books, call-score) only after stripping
  anything private. When unsure, ask the owner before committing.
- `site/green-valley-map-r8q4.html` is an internal ownership map; the owner decided it stays public (12 Nov 2026).
  Don't delete or move it; edit it only when asked.

## Layout
- `site/index.html` the homepage (hero, platform, outcomes, film, questions); `site/style.css` its styles;
  `site/site.js` the products (`apps = {...}`), hash routes, the film dialog and the old-site link redirects
  (`oldLinks`). `site/404.html` the not-found page. `site/privacy.html`, `site/terms.html` placeholders (header only was restyled).
- `site/assets/`: the new site's photos, mp4 clips (`<product>.mp4`) and `practice-film.mp4` (21.9 MB, loaded only on Play), `captions.vtt`,
  `mark.svg`/`brand.svg`, `favicon.ico`, `huddle-icon-180/192.png`. `styles.css`, `app.js`, `site.css` etc. now serve only the legal pages,
  `next/` and the ownership map.
- `site/CNAME` custom domain; `site/_headers` security headers (Cloudflare Pages / Netlify); `netlify.toml`,
  `vercel.json` the same for those hosts.
- `.github/workflows/`: `pages.yml` publishes `site/` to `gh-pages` on push to `main`; `pr-tests.yml` checks every PR;
  `dns-check.yml` and `screenshot.yml` are manual diagnostics against the live domain.
- Shared files (theme, tokens, logo mark, sign-in client/directory/test issuer, backup tools: see `.shared/manifest.json`) are copies of masters in claude-kit/shared: change the master there and run its `shared/sync.mjs`, never the copy here. CI runs `node .shared/check.mjs`.
- `tests/` checks only (not published): `check_site.py`, `smoke.mjs`, `package.json` (Playwright pinned).

## Preview locally
```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory site > /dev/null 2>&1 & echo $! > /tmp/huddle-site.pid
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/   # 200
kill "$(cat /tmp/huddle-site.pid)"                                # stop by PID; never pkill/killall
```
Run from the repo root. Open http://127.0.0.1:8080/ . Google Fonts load from the internet; without it the system fonts are used.

## Tests / checks
- `python3 tests/check_site.py` (no dependencies, < 1 s): HTML well-formed (unclosed, misnested or self-closed `<div/>`
  tags), duplicate ids, `lang`/`<title>`/viewport, every local `href`/`src`/CSS `url()` is relative and exists, every
  `#anchor` exists on its page (`#product/<name>` must be a product `site.js` draws), `site/CNAME` is exactly `huddle.dental`,
  and `_headers`/`netlify.toml`/`vercel.json` keep their security headers.
- `cd tests && npm ci && npx playwright install chromium && node smoke.mjs` (~10 s): every page at desktop
  1366×900 (light) and phone 412×915 (dark): no console errors or exceptions, no missing files, no sideways scroll on
  the phone; on `index.html` the seven products (each with its "For ..." line) and four outcomes, the film dialog and its captions,
  all seven `#product/<name>` pages (sign-in, audience, three steps, own clip or RCM's sample card, Pulse's Live/Planned list)
  the old-site link redirects, the two retired addresses opening `site/copilot/`, and their deleted clips returning 404. Other hosts are stubbed,
  so it needs no network. A video the browser stops loading on purpose (`net::ERR_ABORTED` on an `.mp4`) is not a failure.
  Windows without a Playwright browser: `PW_CHROMIUM="C:\Program Files\Google\Chrome\Application\chrome.exe" node smoke.mjs`.
- Cloud sessions (Playwright's browser download is blocked): `cd tests && npm ci && PW_CHROMIUM=/opt/pw-browsers/chromium node smoke.mjs`.
- CI: `.github/workflows/pr-tests.yml` runs both on every PR (Python 3.12, Node 22, no secrets).
- Never weaken a check to get green. If `site/CNAME` is meant to change, the owner says so and the check changes in the same PR.

## Before a PR
- Run `/pre-pr` (checks above, `/untangle`, `/code-review`). A hook blocks PR creation until it has passed on HEAD.
- Page or copy changes: also `/sim-test` against the local preview (personas in `.claude/personas.md`).
- Changed files: `git diff --stat $(git merge-base HEAD origin/main)`.

## Publish
- Merging to `main` publishes: `pages.yml` force-pushes `site/` to `gh-pages`, live in about a minute. Claude merges its own PR once CI is green and `/pre-pr` passed.
  The guard hook (`.claude/hooks/guard.js`) asks only for what can't be undone: `--remote` writes, secrets, rollbacks, force pushes outside `claude/` branches, protected files. Deploys and pushes to the main branch go through once `/pre-pr` passed on the commit.
- Netlify/Vercel/Cloudflare Pages configs exist but GitHub Pages is the host (see What this is). Rollback: re-run `pages.yml`
  from the previous commit on `main`, or `git revert` the merge. The last revision before the 30 Nov redesign is `gh-pages` `50df13a`
  (published from `e2b57e5`).
- Never run `dns-check.yml` (it changes Pages settings) or `screenshot.yml` (force-pushes `evidence`) without the owner.

## Protected files (`.claude/guard.json`, the hook asks before Read/Edit/Write; it does not see Bash or Grep)
`site/CNAME`, `.env*` (not `.env.example`), `.dev.vars`, `site/_headers`, `netlify.toml`, `vercel.json`, the
`pages`/`dns-check`/`screenshot` workflows, `site/green-valley-map-r8q4.html`, `.claude/settings.json`, `.claude/guard.json`, `.claude/hooks/`.

## Gotchas
- `site/CNAME` must stay `huddle.dental`: GitHub Pages reads it on every publish; changing or deleting it moves or
  drops the custom domain.
- Security headers live in three places (`site/_headers`, `netlify.toml`, `vercel.json`); change them together.
  `vercel.json` has no Permissions-Policy. GitHub Pages, the live host, ignores all three (no custom headers there).
- Links and assets must be relative (`assets/app.js`, not `/assets/app.js`): the github.io copy lives under `/bavan/`.
- Theme follows the OS (`prefers-color-scheme`); `:root[data-theme="dark"|"light"]` overrides it. Check every change in
  both themes; colours are tokens on `:root` in `styles.css`.
- The homepage is one page: the products and measures are drawn by `site.js`, so a product's text lives in its `apps` entry,
  not in HTML. A new product needs an `apps` key, `assets/<key>.mp4`, a `.webp` photo, and a place in the smoke test.
- Old-site section links (`#pricing`, `#contact`, `#products`...) are redirected by `oldLinks` in `site.js`; keep them.
- Only the legal pages, `next/` and the map load `assets/styles.css`; they are not part of the new design.
- Assets are cached for a year (`/assets/*` immutable) on Netlify/Cloudflare: rename a file or add `?v=` when it changes.
