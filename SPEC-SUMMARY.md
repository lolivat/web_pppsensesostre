# SPEC-SUMMARY (read this instead of `.kiro/specs/`)

One-page summary of the frozen Kiro specs (`.kiro/specs/ppp-sense-sostre-website/`, about 85k tokens: do not load them whole; grep for a section when you need a detail). Decisions and current state live in `PROGRESS.md`.

## What it is
Static site generator (Node >= 22.12, ESM, `vitest`) for the **PPP Sense Sostre** dog shelter (Animals Sense Sostre). Spanish only. Output `dist/` is deployed to GitHub Pages (`lolivat.github.io/web_pppsensesostre`). No server code, no database, no cookies, no tracking.

## Pages (all rendered by `src/render/*`)
| File | Content |
|---|---|
| `index.html` | Hero carousel (hero folder photos), intro |
| `manada.html` | "Las personas": who we are, volunteering call, volunteer photo grid (on, consent 2026-12-21) |
| `perros.html` | "Nuestros peludos": filterable catalog (sexo, tamaño, tiempo en el refugio) |
| `dogs/<slug>.html` | Per dog: gallery, videos, description, "Cuéntame más" (Google Form, dog name pre-filled), adopt button |
| `adopta.html` | Adoption steps + link to the Google Form (new tab, no iframe) |
| `ayuda.html` | Accordion (FAQ markup): foster, adopt, donate (Bizum, bank, material), Amazon wish list, volunteer; then 3 merch boxes |
| `faq.html` | PPP-law FAQ |

## Data sources (read-only service account, secrets via env)
- **Google Sheet** (`GOOGLE_SHEET_ID`): required columns `Nombre, Sexo (macho/hembra), Tamaño, Raza, Año de llegada (1990..year), Descripción`; optional `Edad, Instagram`. Bad rows fail the build listing every row.
- **Drive `pictures`** (`GOOGLE_PICTURES_FOLDER_ID`): one folder per dog `YYYYMM_<name>` (name matched to the Sheet ignoring case/accents). Each dog uses its **latest folder with period <= build period**.
- **Hero folder** (`GOOGLE_HERO_FOLDER_ID`), **volunteers folder** (`GOOGLE_VOLUNTEERS_FOLDER_ID`): images only.
- `GOOGLE_SERVICE_ACCOUNT_KEY`: JSON key. Never commit any of these values or the real IDs.
- Media allowlist: jpg/png/webp photos (sharp: decode check, auto-orient, metadata stripped, several widths), mp4/webm videos (<= 100 MiB, metadata stripped with ffmpeg); iPhone .mov (<= 500 MiB source) transcoded to H.264/AAC mp4, max 720p, CRF 26, metadata removed. HEIC produces a warning with a hint. Site size: warn 900 MiB, fail 1 GiB.

## Config (in repo, public)
- `config/placeholders.json`: nav labels, contact emails, instagram/tiktok, forms (adoption/foster/volunteer), wish list, help blocks, donations (Bizum, IBAN validated), logo, `volunteerGrid.enabled` (on since 2026-12, written consent). Values containing `PLACEHOLDER`/`placeholder` are hidden on the site.
- `config/content.json`: every page text as `{ text, status: borrador|revisado }`. Drafts give one warning, never a failure.

## Build
- `npm run build` (env `PERIOD=YYYYMM` + 5 secrets), `npm run build:demo` (fixtures in `demo/`, no secrets) or `npm run build:local -- <dir>` (local folder, see PROGRESS.md).
- CI: `.github/workflows/test.yml` (PRs), `build.yml` (manual, `period` + `demo` inputs, deploy job gated by the `github-pages` environment reviewer).
- Logs go through `redact`; warnings repeated after the summary and appended to `$GITHUB_STEP_SUMMARY`.

## Security rules (never break)
- Meta CSP, `default-src 'none'`, self only; no inline scripts/styles; no iframes in v1.
- All text HTML-escaped; external links `target="_blank" rel="noopener noreferrer"`; URLs https only (urlPolicy).
- No personal data beyond the consented volunteer grid; captions only from human-looking file names; media metadata stripped.
- Actions pinned by full SHA, least-privilege permissions, `npm ci`, exact dependency versions.
- Never invent contact data, statistics or testimonials: use `[TODO: ...]`/placeholders.
