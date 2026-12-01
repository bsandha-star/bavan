# Huddle — marketing website

Static marketing site for **Huddle** (huddle.dental), the AI operating layer for dental groups.
Eight apps on one login, shown by desk: **Workspace** (office managers), **Voice** (recall calls and texts),
**CallScore** (phone coaching), **RCM** (insurance payment posting), **Finance** (books), **HR** (staff files,
time off, payroll checks), **Crew** (rosters, shifts, clock-ins) and **Pulse** (the owners' screen). The copy
is the product vision, not a description of the current internal apps.

No build step. Everything lives in `site/`:

| Path | What it is |
| --- | --- |
| `site/index.html` | The landing page (interactive queue demo, suite map, a section per app, Pulse, before/after day, how it works, integrations, pricing, security, FAQ, demo form) |
| `site/assets/site.css` | Design system and all component styles for the landing page (light + dark) |
| `site/assets/app.js` | Nav, mobile menu, the "Work this queue" demo, form handling |
| `site/assets/huddle-mark.svg` | The logo (Logo D), one file used everywhere; `huddle-icon-*.png` and `huddle-og.png` are rendered from it |
| `site/assets/styles.css` | Old styles, still used by the privacy and terms stubs |
| `site/privacy.html`, `site/terms.html` | Placeholder legal pages |
| `site/_headers` | Security headers for Cloudflare Pages / Netlify |

## Deploy (pick one)

- **Cloudflare Pages:** create a Pages project from this repo. Build command: *none*. Output directory: `site`.
- **Netlify:** connect the repo. `netlify.toml` already points at `site/`.
- **Vercel:** import the repo. `vercel.json` already sets `outputDirectory` to `site`.
- **GitHub Pages:** merge to `main`, then Settings → Pages → Source: *GitHub Actions*. The workflow in `.github/workflows/pages.yml` publishes `site/`.

Preview locally:

```bash
cd site && python3 -m http.server 8080
# open http://localhost:8080
```

## Before launch: placeholders to replace

Search the HTML for `PLACEHOLDER` comments. The list:

1. **Contact details** in the "Book a demo" card and footer: company name, address, phone, sales/support/legal emails (`hello@huddle.dental` etc. are made up).
2. **Testimonials** (three quotes) in the "From the front office" section are illustrative, not real customers.
3. **Demo form endpoint**: `assets/app.js` has a `TODO (launch)` where the form should POST (Formspree, Netlify Forms, HubSpot, or your own API). Until then it says nothing was sent and opens the visitor's e-mail app addressed to admin@huddle.dental.
4. **Privacy and Terms** pages are stubs.
5. **Claims and outcomes** (hours saved, AR reduction, call recovery rate, BAA, encryption, residency) are vision copy; make each true or soften it before launch, and have counsel read the security section.
7. **Integrations wall** lists platforms that are live, in development or on the roadmap; the footer says so. Trim to what is real at launch.
6. **Brand name**: "Huddle" is also used by other software products; check the trademark before buying the domain.
