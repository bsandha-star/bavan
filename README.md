# Huddle — marketing website

Static marketing site for **Huddle** (huddle.dental): the owner-reviewed "Inside the practice" page with seven
products (Workspace, Voice, Call Score, RCM, HR, Finance, Pulse), each saying who it is for, a film and questions.
One product is in private development and is not described here; its old addresses open the locked placeholder `site/copilot/`. The copy says what is live, in pilot and planned; `CLAUDE.md` ("What this is") is
the current description, so read it first.

No build step. Everything lives in `site/`:

| Path | What it is |
| --- | --- |
| `site/index.html` | The homepage (hero, platform, outcomes, film, questions) |
| `site/site.js` | The products (`apps = {...}`), product pages (`#product/<name>`), film dialog, old-link redirects |
| `site/style.css` | All homepage styles |
| `site/assets/mark.svg`, `brand.svg` | The Huddle brand kit v1 mark and lockup (don't redraw) |
| `site/404.html` | Not-found page |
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
3. **Demo form endpoint**: `assets/app.js` has a `TODO (launch)` where the form should POST (Formspree, Netlify Forms, HubSpot, or your own API). Right now it only shows the thank-you state.
4. **Privacy and Terms** pages are stubs.
5. **Claims and outcomes** (hours saved, AR reduction, call recovery rate, BAA, encryption, residency) are vision copy; make each true or soften it before launch, and have counsel read the security section.
7. **Integrations wall** lists platforms that are live, in development or on the roadmap; the footer says so. Trim to what is real at launch.
6. **Brand name**: "Huddle" is also used by other software products; check the trademark before buying the domain.
