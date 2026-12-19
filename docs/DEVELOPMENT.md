# Developer Documentation

## Stack

- **[Eleventy 3](https://www.11ty.dev/)** — static site generator, Nunjucks templates
- **No CSS framework** — `src/assets/css/main.css` implements the design system. The site and editor share font definitions in `src/assets/css/fonts.css`.
- **Vanilla JS** (`src/assets/js/main.js`) — the site fully works with JS disabled; JS adds mobile nav, stone filtering/favorites, and AJAX form submission
- **GitHub Actions → GitHub Pages** deployment

## Local development

```bash
npm install
npm run dev          # http://localhost:8080, live reload
npm run build        # root-path build → _site/
npm run build:pages  # build exactly like CI (PATH_PREFIX=/wgmt/)
```

Node `^22.22.2`, `^24.15.0`, or `>=26` (CI uses 26). The `engines` field in
`package.json` records the supported versions required by the lint tooling.

## Architecture

### Content = data files

Every piece of repeating content is a JSON file in `src/_data/`, injected into
templates as a global of the same name. This shape is deliberate — each file
maps cleanly to a future CMS collection (see Decap section):

| File | Drives | Notes |
|---|---|---|
| `site.json` | Phone, addresses, hours, Formspree ID | Used by every page |
| `nav.json` | Header navigation | Order matters |
| `stones.json` | Stone Library grid on /countertops/ | `image` empty → striped placeholder from `bg` colors; set `image` to a path under `/assets/img/` to show a photo. `type` must match a filter chip label. |
| `materials.json` | 4-card material teaser on home | |
| `projects.json` | Project grid on /gallery/ | |
| `reviews.json` | /reviews/ + one `featured: true` gets the big dark treatment | |
| `cabinets.json` | Door styles + 3-step process on /cabinets/ | |
| `manufacturers.json` | Cabinet-maker cards on /cabinets/ with external catalog links | |
| `tile.json` | 6 category cards on /tile/ | Same `image`-or-`bg` behavior as stones |

### Pages

Each page is a Nunjucks template at `src/*.njk` with front matter
(`title`, `description`, `permalink`). Layout chain: page → `layouts/base.njk`.
Shared blocks live in `src/_includes/partials/`. The dark CTA band that closes
most pages is `partials/cross-cta.njk`, parameterized via a `cta` object set
before the include.

### Design system (main.css)

All design tokens are CSS custom properties on `:root`:

- Colors: `--bg` (cream), `--ink` (near-black), `--bronze` / `--bronze-light`
  (accents), `--muted`/`--faint` (text), `--dark-*` (dark-band palette)
- Fonts: `--display` (Libre Caslon Display — headlines), `--serif`
  (Libre Caslon Text — body/lede/quotes), `--sans` (Instrument Sans — UI)
- `--pad-x` is the global horizontal gutter; it shrinks at each breakpoint,
  and every section uses it, so page margins stay consistent

Breakpoints: `1024px` (tablet: 4-col → 2-col, split bands stack),
`900px` (hamburger nav), `680px` (mobile: single column, stacked CTAs).

Fonts are self-hosted subset woff2 (extracted from the design prototype, same
files Google Fonts serves). No external requests at runtime except Formspree
on form submit and the Google Maps directions link.

### Images

`src/assets/img/` holds WebP derivatives (82 quality, ≤1600px) generated from
the original WordPress media library. The full original library and the
mapping of which original produced which derivative live in the companion
asset-prep workspace (not in this repo): `assets/originals/` +
`assets/manifest.csv` + `assets/curated/MAPPING.csv`.

To add an image: drop a WebP in `src/assets/img/`, reference it as
`/assets/img/name.webp` (root-relative — the path prefix is added at build
time). Regenerate from a source photo with:

```bash
sips --resampleWidth 1600 source.jpg --out tmp.jpg
cwebp -q 82 tmp.jpg -o src/assets/img/name.webp
```

### Path prefix (GitHub Pages subpath)

The site lives at `mrdavidburns.github.io/wgmt/` — a subpath. Eleventy's
`HtmlBasePlugin` rewrites every root-relative `href`/`src` at build time using
`PATH_PREFIX` (see `eleventy.config.js`). **Always write URLs root-relative in
templates** (`/countertops/`, `/assets/img/x.webp`); never hardcode `/wgmt/`.

### Switching to the custom domain (wholesalegmt.com)

1. In `.github/workflows/deploy.yml`, change the build step to `PATH_PREFIX=/ npx eleventy`
2. Add a `src/CNAME` file containing `www.wholesalegmt.com` and add
   `eleventyConfig.addPassthroughCopy({ "src/CNAME": "CNAME" })` to the config
   (or just create `CNAME` via the Pages settings UI)
3. Point DNS: `CNAME www → mrdavidburns.github.io`, apex A records to GitHub
   Pages IPs
4. Settings → Pages → Custom domain → enforce HTTPS

### Contact form (Formspree)

`src/contact.njk` posts to `https://formspree.io/f/{{ site.formspreeId }}`.
`site.json` ships with the placeholder `YOUR_FORM_ID` — **the form will not
deliver until this is replaced**:

1. Create a form at [formspree.io](https://formspree.io) (free tier is fine)
2. Put the form ID in `src/_data/site.json` → `formspreeId`
3. In Formspree settings, restrict the allowed domain to the site's domain

JS intercepts the submit and redirects to `/thanks/` on success; with JS
disabled the native POST still works and Formspree shows its own thank-you.

### JavaScript behaviors (main.js)

- **Mobile nav** — toggles `.is-open` + `aria-expanded` on the hamburger
- **Stone filters** — `.chip[data-filter]` buttons hide/show `[data-stone-type]`
  cards and update the count; "All" is default
- **Favorites** — hearts persist stone names to `localStorage` under
  `wgmt-favs`; the banner on /countertops/ updates with the count
- **Form** — AJAX POST with JSON accept header; falls back to a phone-call
  error message on failure

## Testing

```bash
npx playwright install chromium   # once, downloads the test browser
npm test                          # everything (≈15s)
npm run test:build                # build checks only — fast, no browser
npm run test:e2e                  # browser tests only
```

Both suites build with `PATH_PREFIX=/wgmt/` first, so they test what
actually deploys.

- **Build checks** (`tests/build/`, Node's built-in `node:test`) read `_site/`:
  every expected page exists with a title, one `<h1>` and a meta description;
  no `{{`, `undefined` or `[object Object]` leaks; every internal
  `href`/`src`/`srcset`/meta-refresh/`data-thanks-url` and CSS `url()`
  resolves and carries the path prefix exactly once; sitemap, robots.txt,
  JSON-LD and redirect stubs are sound; the Sveltia bundle is copied and every
  `file:` in `src/admin/config.yml` exists.
- **Browser tests** (`tests/e2e/`, Playwright, Chromium at desktop and Pixel 7
  sizes) serve `_site/` like GitHub Pages (`tests/serve.js`): every sitemap
  page loads without JS errors or 404s, old URLs redirect, mobile nav, stone
  filters and favorites work, the form reaches `/thanks/` (Formspree is mocked —
  no real submissions), and the CMS admin boots. Requests to other sites are
  blocked so tests don't depend on the network.

`.github/workflows/ci.yml` runs the same commands on every pull request.
Renovate's automerge waits for it, so a dependency update that breaks the
site stays open for review instead of merging. On failure, the Playwright
report and traces are attached to the run as an artifact
(`npx playwright show-trace <trace.zip>` to replay).

Add a test when you add a page type or a behavior to `main.js`. Pages listed
in the sitemap and redirects in `redirects.json` are picked up automatically.

## Linting and security checks

```bash
npm run lint        # ESLint (JS), Stylelint (CSS), html-validate (built HTML)
npm run security    # npm audit + signatures, gitleaks, zizmor
npm run check       # lint + security + tests — everything CI runs
```

| Script | Tool | Checks |
|---|---|---|
| `lint:js` | ESLint (`eslint.config.js`) | Bugs in `main.js`, tests and config: undefined/unused variables, unreachable code |
| `lint:css` | Stylelint (`.stylelintrc.json`) | Invalid properties, units, selectors, duplicates. Uses the *recommended* preset — errors only, no formatting rules |
| `lint:html` | html-validate (`.htmlvalidate.json`) | Builds, then validates every page's HTML plus its accessibility preset (e.g. form labels, alt text, button types) |
| `security:deps` | npm | `npm audit` fails on moderate+ advisories; `npm audit signatures` verifies packages came from the npm registry untampered |
| `security:secrets` | [gitleaks](https://github.com/gitleaks/gitleaks) | API keys, tokens and passwords anywhere in git history |
| `security:actions` | [zizmor](https://docs.zizmor.sh/) | Risky GitHub Actions setups: unpinned actions, broad permissions, leaked credentials, injection |

The npm-based tools install with `npm install`. Two need a one-time install
on your machine: `brew install gitleaks` and `brew install uv` (zizmor runs
through `uvx`, pinned in `package.json`).

In CI (`.github/workflows/ci.yml`) these run as separate **lint**,
**security** and **test** jobs on every pull request, so a failure says which
kind of problem it is. gitleaks runs from its official container there.

**Fixing failures:** `npx eslint . --fix` and `npx stylelint "src/**/*.css" --fix`
handle the easy ones. For an npm audit failure, `npm audit fix` usually works;
if no fix exists yet, look at whether the code ships to visitors (only the
Sveltia bundle does) before deciding to wait. To accept a gitleaks false
positive, add the fingerprint it prints to a `.gitleaksignore` file.

Actions are pinned to commit SHAs (with the version in a comment) so a
compromised tag can't change what runs. Renovate updates the pins, the
gitleaks image and zizmor, and automerges them once CI passes.

## Deployment

`.github/workflows/deploy.yml`: on push to `main` → checkout, Node 26,
`npm ci`, `PATH_PREFIX=/wgmt/ npx eleventy`, upload `_site/`, deploy with
`actions/deploy-pages`. No secrets required (uses the built-in `GITHUB_TOKEN`
via Pages OIDC).

One-time repo setup: **Settings → Pages → Build and deployment → Source →
GitHub Actions.**

## Content editor (Sveltia CMS)

Implemented — see [docs/CMS.md](CMS.md) for how it works and the one-time
OAuth setup. Editor lives at `/admin/`, config at `src/admin/config.yml`,
one file collection per `_data` JSON file.

Keep new content in `_data` JSON (not hardcoded in templates) so it stays
editable in the CMS.

## Gotchas

- `.card` sets `display:flex`, which would beat the `hidden` attribute's UA
  style — `[hidden]{display:none!important}` in the reset guards this. Keep it.
- Canonical/OG/JSON-LD URLs are built from `url` in `site.json` — update that
  one field (plus `site_url`/`display_url` in `src/admin/config.yml`
  and `ALLOWED_DOMAINS` on the auth worker) when the custom domain goes live.
- Photo/caption pairing on /gallery/ and the material cards was matched to the
  best available photos from the old site's media library — worth a client
  review pass before launch.
- The header logo is the old site's 180×180 PNG; a vector rebuild would be
  sharper on retina screens.
