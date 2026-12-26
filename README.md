# The Finvocates (`thefinvocates.com`)

Regulatory intelligence platform, public consultation archive, worldwide regulatory dashboard, and **Lython** deterministic compliance compiler.

## Repository Map

- `index.html` — Homepage (hero, manifesto, philosophy teaser, impact summary, regulatory dashboard preview, articles feed)
- `consultations.html` & `consultations/` — Public consultation filings and downloadable PDFs
- `articles.html` & `articles/` — Notes, explainers, and source PDFs (auto-loaded via `script.js`)
- `dashboard.html` & `dashboard.js` — Live RSS aggregator across 20 central banks and market regulators
- `philosophy.html` — *Moment. Mind. Memory.* editorial essay and interactive canvas
- `about.html` — Background and timeline for Chakradhar Kale
- `lython/` — **Lython** deterministic regulatory compiler, redliner UI (`/lython/index.html`), Python CLI/API, and tests
- `style.css` & `script.js` — Shared monochrome editorial design tokens, accessible nav/reveal logic, and GitHub folder feed
- `assets/` — SVG wordmark, favicon, and portrait image
- `robots.txt`, `sitemap.xml`, `404.html` — SEO and GitHub Pages error handling

## Deployment (GitHub Pages + `thefinvocates.com`)

1. Push changes to `main` on `Tejasis17/thefinvocates-site`.
2. GitHub Pages serves from root (`/`) with `CNAME` pointing to `thefinvocates.com`.
3. Enforce HTTPS in **Settings → Pages**.

## Adding Articles or Consultations

- **Articles:** Drop a `.pdf` or `.md` file into `articles/` and push to `main`.
- **Consultations:** Add the PDF to `consultations/` and add a matching card to `consultations.html` (and the Consultations dropdown).
- **Lython Architecture:** Web Mode sends documents over HTTPS to The Finvocates' private RAM-only verification API (`zero disk writes, zero database storage, zero content logging, zero LLMs`). Offline Desktop Mode (`lython.exe`) runs 100% locally on Windows (`127.0.0.1:8765`) with zero network calls.
