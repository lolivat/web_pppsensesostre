# Design Document

## Overview

PPP Sense Sostre's website (also branded "Animals Sense Sostre") is a statically generated, Spanish-only site published on GitHub Pages. A Node.js command-line program (the Site_Generator) runs inside a GitHub Actions workflow (the Build_Workflow). It is triggered manually (`workflow_dispatch`) with a Period (`YYYYMM`, for example `202612`) as input, reads dog data from a Google Sheet, downloads and resizes photos and downloads videos from the dog folders of that period inside the Drive "pictures" folder, downloads and resizes the front page photos (Hero_Folder) and the volunteer photos ("voluntarios" folder), reads all section copy from `config/content.json`, and emits a complete static site into a `dist/` directory. The workflow then publishes `dist/` to GitHub Pages. The catalog is sized for about 40 dogs.

The site is multi-page, plain HTML/CSS/JS:

| File | Section (nav label) | Content |
|---|---|---|
| `index.html` | Front_Page (no nav tab; reached through the Brand_Link) | Hero_Carousel (photos from the Hero_Folder), one short touching headline, call to action to `perros.html` |
| `manada.html` | Who we are ("Nuestra manada") | Grid of Volunteer_Photos with optional captions, "Qué hacemos" text, "¿Te unes?" block with the volunteer requirements, "¿Sigues interesado?" button to the volunteering form, "Conoce nuestro día a día" Instagram button, TikTok button, optional Instagram feed |
| `perros.html` | Dogs ("Nuestros besties") | Filter_Panel and one Dog_Card per dog (big main photo + name, linking to its Dog_Page) |
| `adopta.html` | Adoption ("Adóptame") | Process in 5 steps or fewer, embedded adoption Google Form (iframe), visible "Quiero adoptar" link (new tab) and adoption contact mailto button (To / BCC) |
| `ayuda.html` | How to help ("Ayúdanos") | Ordered, configurable list of Help_Blocks: Acoge, Adopta, Dona (Bizum, transferencia, Material), Merch, Amazon wish list, Ven a ayudar |
| `faq.html` | FAQ ("FAQ") | Accordion of native `<details>`/`<summary>` FAQ_Entries from the Content_Config |
| `dogs/{slug}.html` | Dog_Page | Gallery of photos (gallery if more than one, static image if one) and videos, name, "En el refugio desde {año}", breed, sex, size, optional age, description, "Cuéntame más" (To ppp.sensesostre@gmail.com only) and "Quiero adoptar" buttons, optional Instagram post |

File names are fixed and independent of the marketing labels shown in the Navigation_Bar, so the labels can change without breaking links. The former `index.html` content ("Nuestra manada") now lives in `manada.html`.

Every page shares one layout: `<html lang="es">`, a CSP meta element, header with the Brand_Link (logo and Main_Brand "PPP Sense Sostre", linking to `index.html`), Secondary_Brand "Animals Sense Sostre", the Navigation_Bar at the top right on desktop (Menu_Button below 768px), contact button (mailto Contact_Email) and Instagram and TikTok buttons; footer with both brands, the footer text from the Content_Config, contact, Instagram and TikTok.

The Catalog is pre-rendered as HTML at build time (each Dog_Card carries `data-sex`, `data-size` and `data-time-range` attributes). The client script only toggles card visibility, so there is no runtime data fetch (the CSP can use `connect-src 'none'`) and every dog text is escaped in a single place (the generator).

Design choices and rationale:

- **Node.js** for the Site_Generator: first-class Google APIs client libraries (`googleapis`), native fit for `actions/setup-node`, one language for build logic and client code.
- **Node.js 22 LTS (user decision, replaces Node 20)**: the pinned dependencies `googleapis` 191.0.0, `sharp` 0.35.6, `vitest` 5.1.2 and `fast-check` 4.11.0 require Node >= 22.12. `package.json` declares `"engines": { "node": ">=22.12.0" }`, the Build_Workflow installs Node 22 with `actions/setup-node` (`node-version: "22"`), and local development uses Node 22 LTS (22.12 or later).
- **No framework (plain JS/CSS/HTML)**: the site is small; a framework would add build complexity without benefit.
- **Build-time rendering**: Time_Range is computed as Build_Year minus Arrival_Year at build time (Requirement 6.3); no backend exists after publishing.
- **Sharp** for image processing: resizing, auto-orientation, high-quality encoding and metadata stripping. The same pipeline serves dog photos, Hero_Photos and Volunteer_Photos.
- **Fail-loud on mandatory data**: the arrival year ("Año de llegada") is mandatory. A named row with a missing or invalid year makes the build fail with one error that lists every offending row, so no dog silently lacks its year. The sheet is validated before any Drive download, so the build fails fast.
- **Year only everywhere (user decision)**: the Sheet holds only the year of arrival; the Dog_Page shows "En el refugio desde {año}"; the time-at-shelter filter uses whole years. There is no date formatter any more (the former `formatDate`/`parseDate` and Property 13 are removed).
- **Content in one file (decision)**: all section copy lives in a separate `config/content.json` (the Content_Config), not inside `config/placeholders.json`. Rationale: the copy is reviewed by a non-technical user, so keeping it apart from URLs, IDs and bank data makes reviews and diffs simple and reduces the risk of breaking a URL while editing a text. Both files together form the Placeholder_Config. `placeholders.json` refers to texts only through text keys (for example `titleKey: "help.acoge.title"`).

### Chosen visual style

Style direction (confirmed by the user, inspirational): black and white contrasts for the interface, photos in colour. Rules that apply to every option and to the final Website (Requirements 10.6, 10.7, 10.8, 21.6, 21.7):

- The UI uses only the Monochrome_Palette: black, white and neutral greys (equal R, G and B values) for backgrounds, text, borders, buttons, icons and focus styles. The dog photos and videos are the only colour on the page.
- Photos are never desaturated or filtered: no CSS `filter` (grayscale, sepia, saturate, hue-rotate, opacity tricks that wash out colour) and no `mix-blend-mode` on images or videos. Generated image files stay in full colour (the sharp pipeline does not apply greyscale).
- Text and background pairs meet WCAG 2.1 AA, at least 4.5:1 for normal text. Grey text tones are chosen from a short list of verified pairs.
- The SVG placeholder logo and placeholder dog image use only the Monochrome_Palette.

Task 0 produced three mockups in `design-options/` as variations within this direction: a white-dominant editorial option, a black-dominant cinematic option, and an option alternating black and white sections. They differ in layout and typography, not in palette. Each mockup shows the Front_Page with the carousel, headline and call to action, the five tabs at the top right of the header (Menu_Button on mobile) and an example FAQ accordion (Requirement 21.8).

**Chosen option (user decision, task 0.2): Opción 3 · Blanco y negro alternos** (`design-options/opcion-3.html`). Sections alternate black and white backgrounds, headlines are very heavy and tight, borders are thick, sections carry a number (00, 01, 02…), dog cards have a black name bar with an arrow and FAQ items are boxes. The interface is monochrome; photos and videos are the only colour (Requirements 21.4, 21.5). `design-options/opcion-3.html` is the visual reference for `src/client/styles.css` (task 9.1) and for the renderer templates (tasks 8.1, 8.5, 8.11, 8.13 and 8.15). `opcion-1.html` and `opcion-2.html` stay in `design-options/` only for reference and are not used by the build.

Design tokens taken from `opcion-3.html`:

- **Palette (custom properties set per band)**:
  - `.light`: `--bg: #fff; --fg: #000; --muted: #525252; --ph-bg: #e3e3e3; --ph-fg: #8a8a8a; --line: #000`.
  - `.dark`: `--bg: #000; --fg: #fff; --muted: #bdbdbd; --ph-bg: #262626; --ph-fg: #5e5e5e; --line: #fff`.
  - Each band sets `background: var(--bg); color: var(--fg)`. Dog description text on black uses `#e6e6e6`.
  - Verified contrast pairs: `#000`/`#fff` 21:1, `#525252` on `#fff` 7.8:1, `#bdbdbd` on `#000` 11.3:1. `--ph-*` greys are only for the placeholder image, never for text. All values are neutral greys (Monochrome_Palette).
- **Font**: system stack only, no web fonts: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. Body `400 1rem/1.6`. Weights: 700 (labels, facts values, sample tags), 800 (buttons, nav links, kickers, FAQ questions, carousel buttons), 900 (headlines `.big`, brand name, card names, FAQ numbers).
- **Type scale**:
  - Headline class `.big`: weight 900, `letter-spacing: -.035em`, `line-height: .95`.
  - Front_Page `h1`: `clamp(2.6rem, 11vw, 5.6rem)`. Section `h2.big`: `clamp(2.2rem, 9vw, 4.5rem)`, `margin-bottom: 2rem`. Dog name on Dog_Page: `clamp(3rem, 14vw, 6rem)`. Footer brand: `clamp(2rem, 8vw, 3.2rem)`.
  - Card name: `clamp(1.05rem, 4vw, 1.5rem)`, `letter-spacing: -.02em`. FAQ question: `clamp(1.05rem, 4vw, 1.3rem)`, `line-height: 1.25`.
  - Hero lead text 1.1rem in `--muted`, max 36ch. Dog description 1.05rem. Brand name 1.05rem (1.35rem from 768px), weight 900, `letter-spacing: -.02em`.
  - Kicker (section number line): 0.8rem, weight 800, `letter-spacing: .1em`, uppercase, `--muted`; the number in `<b>` at 1rem in `--fg`. Fact labels (`dt`): 0.72rem, weight 800, `letter-spacing: .1em`, uppercase, `--muted`.
- **Borders**: 3px solid `var(--line)` for buttons, cards, carousel frame, main gallery photo, FAQ boxes and mobile nav links; 2px for thumbnails and fact boxes; 4px solid `#000` under the white main header bar. No border radius except the round header tools (contact pill `999px`, icon buttons 50%).
- **Spacing and layout**: `.wrap` max-width 1200px, horizontal padding 1rem (2rem from 768px). Bands `.band` have vertical padding 3rem (5rem from 768px). Grid gaps: dog grid 1rem (1.5rem from 768px), fact boxes 0.75rem, FAQ 0.75rem, actions 0.75rem. Two-column hero and Dog_Page layouts start at 900px (hero `1fr 1fr`, gap 3rem; Dog_Page `5fr 7fr` with the gallery on the right).
- **Section alternation rule**: header top bar black (secondary brand "Animals Sense Sostre", Contacto pill, Instagram and TikTok round icons); main header bar white with the 4px black bottom border. Inside `<main>` the bands alternate starting with black: the first band is `.dark`, the next `.light`, and so on (in the mockup: black hero, white dog grid, black Dog_Page, white FAQ). The footer is always black. When the last band of a page is also black, the footer gets a 3px white top border so the two bands stay distinct (implementation choice, not shown in the mockup). Each band starts with a kicker `<p class="kicker"><b>NN</b> Label</p>` numbered from 00 on each page, followed by a `.big` heading.
- **Cards (dog grid)**: `<ul class="grid">`, `repeat(auto-fill, minmax(min(100%, 140px), 1fr))` on mobile, 3 columns from 768px. Each card is a single link with a 3px black border; photo `aspect-ratio: 4 / 5`, `object-fit: cover`; below it a black name bar (`#000` background, white text, weight 900, padding `.6rem .8rem`) with a `→` arrow at the right (`::after`, weight 400). On hover and `:focus-visible` the name bar inverts to white on black text.
- **Buttons** (`.btn`): `min-height: 52px`, padding `.75rem 1.5rem`, weight 800, 1rem, 3px border in `--line`, square corners. `.btn-solid` = `--fg` background with `--bg` text; `.btn-line` = `--bg` background with `--fg` text; hover swaps the two. On the Dog_Page the action buttons sit in a wrapping row, each `flex: 1 1 210px` ("Cuéntame más de él" as `.btn-line`, "Quiero adoptar" as `.btn-solid`). Footer social links use `.btn-line` with icon.
- **FAQ boxes**: each question is a `<details>` with a 3px black border, gap 0.75rem between boxes, max-width 860px. The `<summary>` (padding 1rem, weight 800) shows a two-digit counter badge (`decimal-leading-zero`, weight 900, black background, white text) on the left and `+` on the right; the native marker is hidden. When open, the summary inverts to black with white text, the badge to white with black text, and the sign becomes `−`. The answer paragraph has padding 1rem and max 66ch.
- **Header and menu**: below 768px the Menu_Button (`Menú`, weight 800, `min-height: 44px`, black with white text, 3px black border; white with black text when `aria-expanded="true"`) shows and the nav opens as a full-width stack of links, each with a 3px black border, padding `.75rem 1rem`, 1.1rem, weight 800. From 768px the Menu_Button is hidden and the five links sit in a row at the top right on the same line as the Brand_Link, without borders, padding `.45rem .7rem`, 0.95rem; hover inverts to black with white text. Without JavaScript the nav stays visible (see "Navigation placement"). Brand logo 38px (46px from 768px).
- **Carousel controls**: the carousel has a 3px white frame on the black hero. Below the slide, a control row in a grid `1fr 1fr 1fr auto` with a 3px white top border: buttons "Anterior", "Pausar"/"Reanudar", "Siguiente" (black with white text, weight 800, 0.9rem, `min-height: 48px`, 3px white right border; hover inverts) and a status cell "n / total" (weight 800, 0.85rem). The controls are hidden until `app.js` runs, so without JavaScript only the first photo is shown. Focus ring inside the button (`outline-offset: -6px`).
- **Other details**: global focus ring `outline: 3px solid currentColor; outline-offset: 3px`. "Skip to content" link visible on focus. The Dog_Page "En el refugio desde {año}" line is a white label with black text (weight 800, padding `.3rem .7rem`); facts (Raza, Sexo, Tamaño) are 2px-bordered boxes in an auto-fit grid (min 130px). Thumbnails are a 4-column grid with 2px white borders; the video thumbnail carries a play badge with the word "Vídeo". Photos and videos are shown without any filter or blend mode.

### Navigation labels (confirmed by the user)

The user has confirmed these labels. They live in Placeholder_Config (`navLabels`), so changing them later needs no code change.

| Section | File | Confirmed label |
|---|---|---|
| 1. Who we are | `manada.html` | **Nuestra manada** |
| 2. The dogs | `perros.html` | **Nuestros besties** (replaces "Ellos te esperan" everywhere) |
| 3. Adoption process | `adopta.html` | **Adóptame** |
| 4. How to help | `ayuda.html` | **Ayúdanos** (renamed from "Échanos una pata" by the user) |
| 5. FAQ | `faq.html` | **FAQ** (new) |

The default value in `config/placeholders.json` is this confirmed set. Task 0.2 only asks the user to pick the visual style.

Navigation placement (user decision): on viewports of 768px or more the Navigation_Bar sits at the top right of the header, on the same row as the Brand_Link on the left. Below 768px the header shows a Menu_Button (`<button aria-expanded="false" aria-controls="site-nav">Menú</button>`); `app.js` toggles the `hidden` state of the nav and `aria-expanded`. Without JavaScript the nav stays visible (the `hidden` state is only applied by the script on load), so navigation never depends on the script. The Brand_Link (logo and "PPP Sense Sostre") links to `index.html`. The Front_Page is not a Section_Page, so no nav link carries `aria-current` there.

## Architecture

```mermaid
flowchart TD
    A[Maintainer triggers workflow_dispatch<br/>input: period YYYYMM via env var] --> B[Build_Workflow: GitHub Actions]
    B --> C[Load GitHub Secrets as env vars]
    C --> D[Site_Generator: Node.js 22 LTS CLI]
    D --> E[Google Sheets API read-only<br/>read Data_Sheet]
    D --> CC[Load Placeholder_Config + Content_Config<br/>https policy, Draft_Status check, text keys check]
    E --> G[Parse rows by header name: fail loud on missing headers,<br/>missing/invalid arrival year or invalid Sexo]
    G --> F[Google Drive API read-only<br/>list pictures folder, keep YYYYMM_ folders of the period,<br/>download images and videos]
    G --> HF[List Hero_Folder and Volunteers_Folder<br/>images only, same allowlist]
    HF --> SP[Site photos: verify, resize, hero-n / voluntario-n,<br/>volunteer captions from file names]
    SP --> K
    CC --> L
    F --> H[Match folders to dogs<br/>name after first underscore, normalize names]
    H --> S[selectMedia: allowlist by extension AND mimeType<br/>skipped files warned, never downloaded]
    S --> I[Photos: download, verify decode with sharp, auto-orient, strip metadata, resize, q90 variants]
    S --> V[Videos: mp4/webm only, size policy]
    G --> J[Compute year-based Time_Range + Dog_Slug per dog]
    I --> K[Warnings + summary report]
    V --> K
    J --> K
    K --> L[Render static site<br/>Front_Page + 5 section pages + Dog_Pages + CSS/JS + media]
    L --> M[dist/ directory]
    M --> N{Site_Generator<br/>exit code}
    N -->|0 success| O[Deploy dist/ to GitHub Pages]
    N -->|non-zero failure| P[Workflow fails<br/>Pages left unchanged]
```

### Component responsibilities

- **Build_Workflow** (`.github/workflows/build.yml`): orchestrates the pipeline, injects secrets and the period input as environment variables, runs the generator, deploys `dist/` only when the generator exits 0.
- **Site_Generator** (`src/`): a Node.js 22 LTS CLI (`engines.node` `>=22.12.0`) composed of pure, independently testable modules plus thin I/O adapters.

## Components and Interfaces

### 1. Config & Secrets Loader (`src/config/loadConfig.js`)

```javascript
// Given an env-like object and the list of required keys, returns the resolved config or throws.
function loadSecrets(env, requiredKeys) {
  const missing = requiredKeys.filter((key) => !env[key] || env[key].trim() === '');
  if (missing.length > 0) {
    throw new ConfigError(`Missing required GitHub Secret(s): ${missing.join(', ')}`);
  }
  return Object.fromEntries(requiredKeys.map((key) => [key, env[key]]));
}
```

Required keys: `GOOGLE_SERVICE_ACCOUNT_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_PICTURES_FOLDER_ID`, `GOOGLE_HERO_FOLDER_ID`, `GOOGLE_VOLUNTEERS_FOLDER_ID`. The Period arrives in the `PERIOD` environment variable (not a secret).

Decision (secret names): the generator only needs the Pictures_Folder ID, because the Sheet is read by its own ID and the Drive_Root_Folder is never listed. So the secret is `GOOGLE_PICTURES_FOLDER_ID` (not `GOOGLE_DRIVE_ROOT_ID`). The IDs are not hard-coded in the repository; they live in GitHub Secrets and the Volunteer_Guide documents the actual values to set:

| Secret | Value to set |
|---|---|
| `GOOGLE_SHEET_ID` | `1Sjf-C8ZpCOmsb36_XkhrhKorVv_cOpOxOEGJ-u7sDdM` |
| `GOOGLE_PICTURES_FOLDER_ID` | `1DbZ_JHl3CABVR-sT3FGjUB3ivK1xcujq` (folder "pictures") |
| `GOOGLE_HERO_FOLDER_ID` | `1izGEJ97lUwLzAVpgkD9LjyuhdjkjI9uz` (front page carousel photos) |
| `GOOGLE_VOLUNTEERS_FOLDER_ID` | ID of the folder "voluntarios" inside the Drive_Root_Folder (to be created by the user; the ID is set when the folder exists) |
| Drive_Root_Folder (not a secret, informational) | `1JqmdQeMvwoADtHJI_e7mv89gItV9-wsp` (contains the Sheet, "pictures" and "voluntarios"; share this folder with the service account) |

Access: the service account must be given Viewer access to the Drive_Root_Folder (which covers the "pictures" folder, every dog folder and the "voluntarios" folder through inheritance), to the Hero_Folder (shared separately when it is not inside the Drive_Root_Folder) and to the Data_Sheet. Without Viewer access the Sheets and Drive calls fail with a permission error, reported as `SheetReadError` or a Drive error.

### 2. Period Validator (`src/validation/period.js`)

```javascript
// Accepts only a 4-digit year followed by a month 01-12, e.g. "202612".
function validatePeriod(period) {
  const match = /^(\d{4})(\d{2})$/.exec(period ?? '');
  if (!match) return { valid: false, reason: 'expected pattern YYYYMM' };
  const month = Number(match[2]);
  if (month < 1 || month > 12) return { valid: false, reason: 'expected pattern YYYYMM with month 01-12' };
  return { valid: true };
}
```

### 3. Sheets Client & Row Parser (`src/data/sheetsClient.js`, `src/data/parseDogs.js`)

- `sheetsClient.js`: thin adapter over `spreadsheets.values.get`, scope `https://www.googleapis.com/auth/spreadsheets.readonly`. On API failure throws `SheetReadError` (Requirement 3.5).
- `parseDogs.js`: pure function converting raw rows into `Dog` objects.

```javascript
// rows: string[][]. The first row is the header; columns are located BY HEADER NAME, not by position.
// Header matching uses normalizeName (case, accent and whitespace insensitive):
//   required: Nombre, Sexo, Tamaño, Raza, Año de llegada, Descripción
//   optional: Edad (integer years), Instagram (post URL)
// Extra columns are ignored; column order is irrelevant.
// returns { dogs: Dog[], warnings: Warning[] }
// throws ConfigError-style InvalidDogDataError naming every missing required header (before reading any row);
// throws InvalidDogDataError { rows: [{ rowNumber, name, rawValue }] } after evaluating ALL rows,
// when any row with a name has a missing or invalid Año de llegada (parseArrivalYear), or a missing/invalid Sexo.
function parseDogRows(rows, buildDate) { /* ... */ }
```

Order of checks: (1) header check, failing with `Missing required column(s) in the Sheet: Sexo, Raza, Año de llegada`; (2) per-row evaluation of every row. Rows without a Nombre are skipped with a `missing-name` warning. Rows with a name and a missing or invalid Año de llegada (see `parseArrivalYear` in component 10: 4 digits, 1990 to Build_Year), or a Sexo that is not `macho` or `hembra` (normalized, so "Hembra" and "HEMBRA " pass), are collected; after the last row, if either list is not empty, `InvalidDogDataError` is thrown, listing both groups. Example message:

```
Año de llegada is mandatory (4-digit year from 1990 to 2026). 3 row(s) are missing or invalid:
  - row 4 (Luna): ""
  - row 9 (Toby): "2030"
  - row 11 (Kira): "03/2021"
Sexo must be macho or hembra. 1 row(s) are invalid:
  - row 6 (Nube): "hembrita"
```

`Raza` is a required header; its value is stored as `dog.breed` (escaped by the renderer) and shown on the Dog_Page. An empty Raza cell is not a build error (same treatment as Tamaño).

`Edad` is optional: when present and a non-negative integer, `dog.age` is set; when present and not a non-negative integer (for example "8 años", "-1", "2.5"), the value is ignored and an `invalid-age` warning naming the row number and dog is recorded. An empty Edad cell is not a warning. The stored `sex` is the normalized value (`macho` or `hembra`) displayed capitalised by the renderer; `Instagram` replaces the former `instagram_url` column name.

Sheet state at the time of this change: the demo Sheet has the header row Nombre, Edad, Tamaño, Descripción and one row (Roïbos, 8, grande, "osito amoroso con ojitos de caramelo"). The user must add the columns "Sexo", "Raza" and "Año de llegada" (and fill them) before the first real build; a former "Fecha de llegada" column must be replaced by "Año de llegada". The setup guide says so.

### 4. Name Normalizer (`src/matching/normalizeName.js`)

```javascript
function normalizeName(raw) {
  return raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().replace(/\s+/g, ' ').toLowerCase();
}
```

### 5. Slug Generator (`src/domain/slug.js`)

```javascript
// slugify: normalizeName, replace every run of characters outside [a-z0-9] with '-', trim '-'.
// Empty result falls back to 'perro'.
function slugify(name) { /* ... */ }

// assignSlugs: deterministic, input order preserved. A repeated slug gets '-2', '-3', ... appended.
// returns string[] with the same length as names, all unique.
function assignSlugs(names) { /* ... */ }
```

### 6. Contact Links (`src/domain/contactLinks.js`)

```javascript
// buildMailto({ to, bcc, subject }): to and bcc are arrays of addresses (bcc optional; omitted for the
// Dog_Page and Acoge links).
// Every address and the subject go through encodeURIComponent, so CR/LF, '&', '?', '#' and spaces
// cannot break out of a value or inject headers. Output form:
//   mailto:<to joined by ','>?bcc=<bcc joined by ','>&subject=<subject>
// (the bcc parameter is omitted when bcc is empty). The only '?' is the one that starts the query and the
// only '&' characters are the separators between parameters; each address inside a list is encoded
// separately and the list separator ',' is the only literal comma.
function buildMailto({ to, bcc = [], subject }) { /* ... */ }

// Adoption contact link (Adoption page): To Adoption_To, BCC Adoption_Bcc, fixed Spanish subject.
function buildAdoptionContactLink(adoption) { /* ... */ }

// 'feminine' | 'masculine' | 'neutral', based on normalizeName(sex):
// feminine: hembra   masculine: macho   neutral: anything else (cannot occur for sheet data, because
// the parser rejects any other Sexo; kept as a defensive default)
function genderOf(sex) { /* ... */ }

// feminine -> 'Cuéntame más de ella'; masculine -> 'Cuéntame más de él'; neutral -> `Cuéntame más de ${name}`
function moreInfoLabel(sex, name) { /* ... */ }

// subject: `Quiero saber más de ${name}`; To: Contact_Email (ppp.sensesostre@gmail.com) ONLY, no bcc, no cc.
// Output form: mailto:ppp.sensesostre%40gmail.com?subject=<encoded subject>  (subject is the only parameter)
function buildMoreInfoLink(contactEmail, name) { /* buildMailto({ to: [contactEmail], subject }) */ }

// Acoge Help_Block: To Contact_Email only, subject "Quiero ser casa de acogida", no bcc.
function buildFosterContactLink(contactEmail) { /* ... */ }
```

The label is escaped by the renderer; the dog name is never concatenated into a URL without `encodeURIComponent`.

Decision (recipients, user decision replacing the former "same split for consistency" rule):

| Link | To | BCC | Subject |
|---|---|---|---|
| Adoption page contact button (`buildAdoptionContactLink`) | `adopciones.ass@gmail.com` (`contact.adoption.to`) | `ppp.sensesostre@gmail.com` (`contact.adoption.bcc`) | fixed Spanish subject |
| Dog_Page "Cuéntame más de él/ella" (`buildMoreInfoLink`) | `ppp.sensesostre@gmail.com` (`contact.email`) only | none | `Quiero saber más de {name}` |
| Acoge Help_Block (`buildFosterContactLink`) | `ppp.sensesostre@gmail.com` (`contact.email`) only | none | `Quiero ser casa de acogida` |
| Header/footer contact button | `ppp.sensesostre@gmail.com` | none | none |

The earlier decision to give the Dog_Page button the same To/BCC split as the Adoption page is removed. Note that BCC support in `mailto:` depends on the visitor's mail client; the major clients honour the `bcc` parameter.

### 7. Media Classification (`src/domain/media.js`)

```javascript
const MiB = 1024 * 1024;
const VIDEO_WARN_BYTES = 50 * MiB;   // include, with warning
const VIDEO_MAX_BYTES = 100 * MiB;   // above this the file is excluded, with warning
const SITE_WARN_BYTES = 900 * MiB;   // total size warning
const SITE_MAX_BYTES = 1024 * MiB;   // above this the build fails (GitHub Pages limit: 1 GB)

// Allowlist (closed set). Each entry pairs one extension with exactly one Drive mimeType:
//   .jpg, .jpeg -> image/jpeg      .png -> image/png      .webp -> image/webp
//   .mp4        -> video/mp4       .webm -> video/webm
// Everything else is outside the allowlist (pdf, docx, txt, zip, exe, svg, html, heic, mov, ...).
//
// file: { name, mimeType, size }.
// Returns { kind: 'image' | 'video' | 'ignored', reason }.
//   image/video: the extension (case-insensitive, last segment only) AND the mimeType both belong to
//                the SAME allowlist entry. reason is 'allowed'.
//   ignored: reason is one of
//     'extension-not-allowed'  extension is not in the allowlist
//     'mimetype-not-allowed'   mimeType is not in the allowlist
//     'type-mismatch'          both are allowlisted but belong to different entries (e.g. .jpg with video/mp4)
//     'heic-unsupported'       heic/heif extension or mimeType (sharp prebuilt binaries cannot decode HEIC)
//     'mov-unsupported'        mov extension or mimeType video/quicktime (typical iPhone video)
//     'folder'                 mimeType application/vnd.google-apps.folder (nested subfolder)
// Pure and total: never throws, never returns image/video for any input outside the allowlist.
function classifyMedia(file) { /* ... */ }

// Splits the files listed in ONE Dog_Folder using classifyMedia. Called once per dog by the generator,
// before any download, so skipped files are never downloaded and each produces exactly one warning.
// Returns { images: File[], videos: File[], warnings: Warning[] }
// (warnings: 'skipped-file' per ignored file, 'nested-folder' per subfolder).
function selectMedia(dogName, files) { /* ... */ }

// Returns 'include' | 'include-with-warning' | 'exclude'.
function videoSizePolicy(sizeBytes) { /* <= 50 MiB include; <= 100 MiB warn; otherwise exclude */ }
```

GitHub Pages limits (verified against the official GitHub documentation): published site no larger than 1 GB; soft bandwidth limit of 100 GB per month; deployment times out after 10 minutes; soft limit of 10 builds per hour; repository files trigger a warning at 50 MB and are blocked at 100 MB. The thresholds above (video warning at 50 MiB, exclusion at 100 MiB, site warning at 900 MiB) are consistent with these limits and are kept.

Two further rules follow from the limits:
- The whole build and deploy must finish within 10 minutes, so photo and video downloads must stay within that budget.
- A published site over 1 GB makes publication fail. The generator therefore fails the build with a clear error message stating the total size and the 1 GB limit when the total size of `dist/` exceeds 1 GB (`SITE_MAX_BYTES = 1024 * MiB`), before the deploy step. Between 900 MiB and 1 GB it only reports the `site-size` warning.

The thresholds are constants and can be revisited if GitHub Pages limits change.

### 8. URL Policy (`src/security/urlPolicy.js`)

```javascript
// Accepts only absolute https URLs (no credentials in the URL). Rejects javascript:, data:, http:, relative values.
function isAllowedHttpsUrl(value) { /* ... */ }

// Accepts https://(www.)instagram.com/(p|reel|tv)/<id>[/][?query]; id matches [A-Za-z0-9_-]+.
// Returns { valid: true, embedUrl: 'https://www.instagram.com/<type>/<id>/embed' } or { valid: false }.
function parseInstagramPostUrl(value) { /* ... */ }

// Accepts an https URL on host docs.google.com whose path starts with /forms/.
// Returns { valid: true, embedUrl } where embedUrl is the original URL with the query parameter
// embedded=true added (existing parameters kept), or { valid: false } (the page then renders only the link).
function parseGoogleFormUrl(value) { /* ... */ }

// Validates every URL field of Placeholder_Config; throws ConfigError naming the offending field.
// Covered fields: instagram.url, tiktok.url, forms.* (forms.volunteer is the real Volunteer_Form_URL
// https://forms.gle/1dnnH9YYvGz8Ch7y8), every external Help_Block link and button URL
// (helpBlocks[i].links[j].url, with merch buttons and the Amazon wish list included), every FAQ link
// (content faq[i].links[j].url), logo, etc.
// Internal Help_Block links ({ label, page }) are validated by isInternalPageLink instead of the https rule.
// donations.bizum.url is optional: it is validated (https only) only when present and non-empty.
function assertConfigUrls(config, content) { /* ... */ }

// True only for one of the fixed page file names:
// index.html, manada.html, perros.html, adopta.html, ayuda.html, faq.html. Anything else (paths, '..',
// schemes, query strings) is rejected with a ConfigError naming the field, e.g. helpBlocks[1].links[0].page.
function isInternalPageLink(value) { /* ... */ }

// IBAN validation (src/security/iban.js). Pure.
// normalizeIban(value): remove spaces, upper case.
// isPlaceholderIban(value): true when the value contains the text "placeholder" (case-insensitive).
// isValidIban(value): after normalizeIban, true only when the generic structure matches
//   ^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$ AND the mod-97 checksum equals 1 (move the first four characters to the
//   end, map letters A-Z to 10-35, compute the remainder in chunks to avoid big integers);
//   for country code ES the value must in addition be exactly "ES" + 22 digits.
// assertBankConfig(config): when the IBAN is not a placeholder and not valid, throws ConfigError naming
//   the field `donations.bank.iban`.
function isValidIban(value) { /* ... */ }
```

### 9. Drive Client, Photo Matcher, Image Pipeline (`src/data/driveClient.js`, `src/matching/matchFolders.js`, `src/images/*`)

- `driveClient.js`: thin adapter over Drive `files.list` and `files.get`, scope `https://www.googleapis.com/auth/drive.readonly`. `listPicturesEntries(picturesFolderId)` (the ID comes from `GOOGLE_PICTURES_FOLDER_ID`; no folder lookup by name is needed any more) returns `{ folders, looseFiles }`: entries whose mimeType is the Drive folder type are candidate folders; every other entry is a loose file (ignored with a `loose-file` warning, never downloaded). `listFiles(folderId)` returns each entry's `name`, `mimeType`, `size` only (metadata, no content); subfolders appear with the folder mimeType and are never listed recursively. `downloadFile` is called only for files that `selectMedia` accepted.
- `periodFolders.js` (`src/matching/periodFolders.js`, pure):
  - `parseDogFolderName(name)` returns `{ period, dogNamePart }` when the name matches `^(\d{4})(0[1-9]|1[0-2])_(.+)$` (period = the first six characters, dogNamePart = everything after the FIRST underscore, accents allowed, for example `202612_roïbos` gives `202612` and `roïbos`), otherwise `null`.
  - `selectPeriodFolders(folders, period)` returns `{ dogFolders, warnings }`. A folder whose parsed period equals the requested Period becomes a Dog_Folder (carrying `dogNamePart`). A folder that parses but belongs to another period is ignored silently (no warning, Requirement 4.17). A folder whose name does not parse gets an `invalid-folder-name` warning naming the folder and is not used (Requirement 4.18). When `dogFolders` is empty it throws `FolderNotFoundError` whose message names the Period (Requirement 1.4), so the build fails before any download.
- `matchFolders.js`: pure pairing of normalized `dogNamePart` values to dogs (`matchFoldersToDogs(dogs, dogFolders)`), using `normalizeName` on both sides, so "roïbos" matches the Sheet value "Roïbos". The prefix `YYYYMM_` is never part of the compared text.

Drive structure the generator assumes:

```
Drive_Root_Folder (1JqmdQeMvwoADtHJI_e7mv89gItV9-wsp)
├── Data_Sheet (Google Sheet, 1Sjf-C8ZpCOmsb36_XkhrhKorVv_cOpOxOEGJ-u7sDdM)
├── pictures (1DbZ_JHl3CABVR-sT3FGjUB3ivK1xcujq)
│   ├── 202612_roïbos/   (photos and videos)
│   └── 202611_luna/     (other period: ignored silently when building 202612)
└── voluntarios (GOOGLE_VOLUNTEERS_FOLDER_ID)
    ├── Ana_y_Luis.jpg   (caption "Ana y Luis")
    └── _grupo.jpg       (no caption)

Hero_Folder (1izGEJ97lUwLzAVpgkD9LjyuhdjkjI9uz, GOOGLE_HERO_FOLDER_ID)
└── *.jpg|png|webp       (front page carousel photos)
```

- `sitePhotos.js` (`src/images/sitePhotos.js`): the Hero_Folder and Volunteers_Folder pipeline (Requirements 23, 24).
  - `listFiles(folderId)` (same Drive adapter) gives the metadata of the folder; `selectImagesOnly(folderLabel, files)` reuses `classifyMedia` and keeps only entries with `kind: 'image'`. Allowed videos get a `skipped-file` warning with reason `images-only`; every other ignored file keeps its `classifyMedia` reason (HEIC and MOV hints included); subfolders get `nested-folder`. Nothing skipped is downloaded.
  - Accepted images go through the same download, decode check (`corrupt-image` on failure), `resizeToMaxWidth` and `planImageVariants` steps as dog photos. Output names are generated, never taken from Drive: `dist/images/hero-{n}-{width}.jpg` and `dist/images/voluntario-{n}-{width}.jpg` (Requirement 20.21).
  - `volunteerCaption(fileName)` (pure): if the name starts with `_` return `''`; otherwise drop the last extension (text after the last `.`), replace every `_` with a space, collapse whitespace and trim. Examples: `Ana_y_Luis.jpg` gives `Ana y Luis`, `_grupo.jpg` gives `''`, `Marta.perez_2.webp` gives `Marta.perez 2`. The caption is plain text, escaped by the renderer; it is never used in a path.
  - Volunteer order: sort by `normalizeName(fileName)` ascending (deterministic). Hero order: same rule.
  - Empty results: zero accepted hero images give a `hero-empty` warning and the renderer uses `assets/placeholder-hero.svg`; zero accepted volunteer images give a `volunteers-empty` warning and the grid is omitted.
- `resize.js`: wrapper around `sharp`.

```javascript
// Applies EXIF orientation (.rotate()), then resizes so width <= maxWidth without enlarging,
// encodes JPEG quality 90, chroma subsampling 4:4:4, and drops all metadata (including GPS).
async function resizeToMaxWidth(buffer, maxWidth = 1600) { /* ... */ }
```

- `variants.js`:

```javascript
// Pure. Given the resized photo width w (<= 1600), returns the ascending, unique list of
// variant widths: every value of [400, 800, 1200, 1600] that is < w, plus w itself.
function planImageVariants(width) { /* ... */ }
```

- `photoPipeline.js`: receives the `images` list that `selectMedia` produced for each matched dog (it never sees skipped files). For each image: download, then verify with `sharp` that the content decodes and that the detected format is jpeg, png or webp (corrupt or disguised content is discarded and a `corrupt-image` warning is recorded); then resize (re-encoding from decoded pixels), write the variants to `dist/images/{slug}-{n}-{width}.jpg` and fill `photos`. Output names come from the Dog_Slug and a sequence number; Drive file names are never used in output paths (Requirement 20.12). Unmatched dog or empty folder (including a folder whose files were all skipped or failed decoding) gives `photos: []` and a `no-photos` warning; unmatched folders give `unmatched-folder` warnings; dogs are always retained.
- `videoPipeline.js`: receives the `videos` list that `selectMedia` produced for each matched dog, applies `videoSizePolicy`, downloads included videos to `dist/videos/{slug}-{n}.{mp4|webm}` (the extension comes from the allowlist entry, not from the Drive name), and records `large-video` and `video-skipped` warnings. After rendering, the generator sums the size of `dist/` and records a `site-size` warning above `SITE_WARN_BYTES`.
- Skipped files (outside the allowlist, extension and mimeType mismatch, HEIC, nested subfolders, loose files in the Pictures_Folder) are decided from Drive metadata only: they are never downloaded, processed or published, and each produces exactly one warning naming the dog folder (when applicable) and the file name.
- HEIC and MOV decision: the `sharp` prebuilt binaries do not include a HEVC decoder (HEIC/HEIF), so HEIC cannot be supported without a custom libvips build, and iPhone `.mov` videos are not in the video allowlist (mp4/webm only). Both stay unsupported and the build does no conversion. They are skipped from metadata, never downloaded, with reasons `heic-unsupported` and `mov-unsupported`. The warnings are actionable and stay in the build log and in the summary:
  - `.heic`/`.heif`: "HEIC no soportado: exporta la foto como JPEG o ajusta en el iPhone Ajustes > Cámara > Formatos > 'Más compatible'."
  - `.mov`: "MOV no soportado: exporta el vídeo como MP4 o usa en el iPhone Ajustes > Cámara > Formatos > 'Más compatible' (H.264)."
  - The message always also names the dog folder and the file name. `formatWarning` appends the hint according to `warning.reason`.
- Deferred option: automatic HEIC and MOV conversion in the build (for example `heif-convert` for photos and `ffmpeg` for videos, which would need extra tools in the runner and more build time within the 10-minute limit) is deliberately deferred to a possible future version. It is out of scope now; the Volunteer_Guide and the actionable warnings cover the need instead.
- Volunteer_Guide: a short non-technical Spanish document (`docs/guia-voluntarios.md` or a README section) covers the `YYYYMM_nombre` dog folders inside "pictures" (for example `202612_roïbos`, name matched to the Sheet ignoring case and accents), the Sheet columns (required Nombre, Sexo, Tamaño, Raza, Año de llegada as a 4-digit year from 1990 to the current year, Descripción; optional Edad, Instagram; add the columns Sexo, Raza and Año de llegada to the existing Sheet and replace any "Fecha de llegada" column), accepted formats (jpg/png/webp and mp4/webm), the iPhone setting "Formatos > Más compatible", the Hero_Folder (front page photos, photos only) and the "voluntarios" folder (photos only; the file name becomes the caption, `Ana_y_Luis.jpg` shows "Ana y Luis", a name starting with `_` shows no caption), how to edit a text in `config/content.json` and switch its `status` from `borrador` to `revisado`, how to run the GitHub Actions workflow entering the period (YYYYMM), how to read the build warnings, the IDs to set in GitHub Secrets (table above), the Viewer access of the service account to the Drive_Root_Folder, the Hero_Folder and the Sheet, and the pre-first-build setup checklist (Instagram URL, TikTok URL, merch URLs, IBAN data, Bizum data, foster form URL, logo, service account with Viewer access, the five GitHub Secrets, the hero and voluntarios folders, review of the draft texts, and the two legal reviews described in "Legal and content review notes") (Requirement 22).

### 10. Arrival Year and Time Range Calculator (`src/domain/arrivalYear.js`, `src/domain/timeRange.js`)

```typescript
// Accepts only exactly 4 digits (after trimming) forming a year with 1990 <= year <= buildYear.
// "2021" -> { valid: true, year: 2021 }; "", "21", "2021.0", "03/2021", "1989", buildYear + 1 -> { valid: false }.
function parseArrivalYear(raw: string, buildYear: number): { valid: true; year: number } | { valid: false };

type TimeRange = '<1y' | '1-2y' | '3-5y' | '>5y';
// years = buildYear - arrivalYear (always >= 0 because parseArrivalYear rejects future years)
//   0 -> '<1y' ("Menos de 1 año", same year)
//   1..2 -> '1-2y' ("1-2 años")
//   3..5 -> '3-5y' ("3-5 años")
//   >= 6 -> '>5y' ("Más de 5 años")
function computeTimeRange(buildYear: number, arrivalYear: number): TimeRange;

const TIME_RANGE_LABELS = { '<1y': 'Menos de 1 año', '1-2y': '1-2 años', '3-5y': '3-5 años', '>5y': 'Más de 5 años' };
```

The former `formatDate`/`parseDate` module (DD/MM/YYYY) is removed: the Sheet holds only the year and the Dog_Page shows "En el refugio desde {año}" (Requirement 5.4, 15.3). Build_Year is `buildDate.getUTCFullYear()`, read once at startup so every dog uses the same value.

### 11. Filter Options Builder and Filter Function (`src/domain/filterOptions.js`, `src/domain/applyFilters.js`)

```javascript
function buildFilterOptions(dogs) { /* distinct first-seen sex and size; four fixed year-based time ranges with TIME_RANGE_LABELS */ }
function applyFilters(dogs, selection) { /* every non-empty criterion must match; empty selection returns all */ }
```

`applyFilters` is a browser-compatible ES module reused by the client.

### 12. HTML Renderer (`src/render/*`)

- `escape.js`: `escapeHtml(text)` escapes `& < > " '`; used for every text and attribute value.
- `text.js`: `t(content, key)` returns the escaped text value of a Content_Entry and throws `ConfigError` naming the key when it is missing (a second safety net behind `assertContentKeys`). The Draft_Status is never rendered.
- `layout.js`: shared page shell. Takes `{ title, currentSection, rootPrefix, content, embedsFrame }` (`currentSection` is `null` on the Front_Page) and returns the full HTML: `<html lang="es">`, CSP meta, header (Brand_Link = logo + Main_Brand linking to `{rootPrefix}index.html`, Secondary_Brand, the Menu_Button, the Navigation_Bar `<nav id="site-nav">` with the five links in order manada, perros, adopta, ayuda, faq and `aria-current="page"` on the current link, contact button, and the Instagram and TikTok icon buttons), `<main>`, footer (both brands, footer text `footer.text` from the Content_Config, contact, and the labelled "Instagram" and "TikTok" buttons). Decision (global social buttons, Requirement 18.6 to 18.8): the header shows compact icon buttons for Instagram and TikTok (inline SVG in the Monochrome_Palette, each link with an `aria-label` such as "Instagram" or "TikTok" and `title`, so the accessible name is present although there is no visible text), and the footer shows the same two links as buttons with visible text labels. Icons keep the header compact on mobile from 320px; the labelled footer buttons give the clear text alternative. All four links use `target="_blank"` and `rel="noopener noreferrer"`. The icons are inline SVG or files in `assets/` (no external icon font, no inline `style`). `rootPrefix` is `''` for top-level pages and `'../'` for `dogs/` pages, so every internal link and asset path resolves.
- `renderSections.js`: renders `perros.html`, `adopta.html`, `ayuda.html`. The Front_Page, the Who_We_Are page and the FAQ_Page have their own renderers (`renderHome.js`, `renderManada.js`, `renderFaq.js`, below) so they can be built and tested independently.
  - `perros.html` ("Nuestros besties", about 40 dogs): Filter_Panel (sex, size and the four year-based Time_Ranges) and one Dog_Card per dog: `<a href="dogs/{slug}.html">` wrapping the first photo as a big main photo spanning the full card width (`srcset`, `width`, `height`, `loading="lazy"`, `alt` containing the dog name) and the escaped name; placeholder image when there is no photo; `data-sex`, `data-size`, `data-time-range`; a hidden "no dogs found" message.
  - `adopta.html`: `<ol>` of at most 5 steps; the embedded adoption Google Form; a visible "Quiero adoptar" link (adoption form, `target="_blank"`, `rel="noopener noreferrer"`) as fallback; and the adoption contact mailto button (To `adopciones.ass@gmail.com`, BCC `ppp.sensesostre@gmail.com`). The iframe `src` is the configured Adoption_Form_URL with the query parameter `embedded=true` added (the form embedding mode supported by Google Forms); the iframe has `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"`, `referrerpolicy="no-referrer"`, `loading="lazy"` and a `title` ("Formulario de adopción"). The iframe is rendered only when the URL is an https URL on host `docs.google.com` with a path starting `/forms/` (`parseGoogleFormUrl`); otherwise only the link is rendered. This page, and only this page, gets `frame-src https://docs.google.com` in its CSP. The fixed height of the iframe is set with the `height` attribute and a CSS class (no inline style). Because Google may refuse to render in some browsers (privacy settings, blocked third-party content), the visible "Quiero adoptar" link is always present and is the supported fallback.
  - `ayuda.html` ("Ayúdanos"): the Help_Blocks rendered in the order of the `helpBlocks` array (Requirement 14.13), each as a `<section>` with the escaped title and short text read from the Content_Config through `titleKey` and `textKey`. Initial order: Acoge, Adopta, Dona, Merch, Amazon wish list, Ven a ayudar (Requirement 14.32). The list stays non-exhaustive and configurable. Block types, selected by the `type` field of each block:
    - `acoge` (Requirement 14.27, 14.4): short text, a contact button built by `buildFosterContactLink` (mailto To `ppp.sensesostre@gmail.com` only, subject "Quiero ser casa de acogida", no bcc) and the foster form link (`forms.foster`, placeholder until provided; new tab).
    - `donate` (Dona, Requirement 14.29): a group block whose `subBlocks` array is rendered in order as nested `<section>` elements with `<h3>` titles: `bizum`, `bank`, `material`.
    - `bizum` (sub-block of Dona, Requirement 14.5 to 14.12, kept as is): a short emotive Spanish call to donate (Content_Config key `help.dona.bizum.text`, for example "Cada donativo les da una oportunidad: comida, veterinario y un hogar mientras esperan una familia"), the Bizum_Identifier and Bizum_Concept as visible, selectable text, a "Copiar" button for the identifier (enhanced by `app.js`), and, only when `donations.bizum.url` is configured, a "Donar por Bizum" link with `target="_blank"` and `rel="noopener noreferrer"`. Without a URL the block still shows identifier and concept as text.
    - `merch`: title "Llévate nuestro merch" and three buttons "Calendario", "Tote bag", "Sudadera", each an anchor to its configured https URL with `target="_blank"` and `rel="noopener noreferrer"`.
    - `bank`: IBAN, beneficiary and concept as visible, selectable text, a "Copiar" button for the IBAN (same pattern as Bizum, `data-copy` attribute enhanced by `app.js`; the IBAN stays selectable text without script), and no privacy note for visitors. The privacy note is a maintainer-facing `privacyNote` field of the bank entry in the Placeholder_Config (not rendered), see Placeholder_Config.
    - `material` (sub-block of Dona, Requirement 14.30): short text describing in-kind donations (`help.dona.material.text`) and a `<ul>` of the Material_Items (`help.dona.material.items`, an ordered list of Content_Entries, for example "Pienso para perros adultos", "Mantas y toallas", "Correas y arneses"), each escaped.
    - `links`: generic block with a title, short text and one or more link buttons. Used for Adopta (one Internal_Page_Link `{ label, page: "adopta.html" }`, same tab, no `target`), the Amazon wish list ("Lista de deseos de Animals Sense Sostre", linking to the real Amazon_Wishlist_URL) and Ven a ayudar ("Ven al refugio", `urlFrom: forms.volunteer`, the real Volunteer_Form_URL). Every external link has `target="_blank"` and `rel="noopener noreferrer"`; Internal_Page_Links open in the same tab.
    All values are escaped and passed through verbatim, with no placeholder-versus-real branching. An unknown `type` fails schema validation, so the list stays extensible by adding a new block of an existing type.
- `renderHome.js`: renders `index.html` (Front_Page, Requirement 23): a `<section class="hero" aria-roledescription="carrusel" aria-label="Fotos de nuestros perros">` holding every Hero_Photo as `<figure class="hero-slide">` (`srcset`, `width`, `height`, `alt` from `home.heroAlt`; the first slide eager, the others `loading="lazy"` and `hidden`), a controls group with native `<button type="button">` elements "Anterior", "Pausar" and "Siguiente" (rendered only when there are 2 or more Hero_Photos), and a visually hidden `aria-live="polite"` status ("Foto 2 de 5"). One Hero_Photo: a single static `<img>`, no controls. Zero: `assets/placeholder-hero.svg`, no controls. Below the carousel: `<h1>` headline (`home.headline`) and the call to action `<a class="cta" href="perros.html">` (`home.cta`, for example "Conoce a nuestros besties"). Without JavaScript only the first slide is visible, so the page is a static image.
- `renderManada.js`: renders `manada.html` (Who_We_Are page, Requirement 8): in order, the volunteer grid (`<ul class="volunteer-grid">` of `<figure>` with `<img>` and, when the Volunteer_Caption is not empty, `<figcaption>`; `alt` = caption or "Voluntario/a de Animals Sense Sostre"; omitted when there are no Volunteer_Photos), "Qué hacemos" (`manada.queHacemos`), "¿Te unes?" (`manada.teUnes.intro` and a `<ul>` of `manada.teUnes.requirements`), "¿Sigues interesado?" (`manada.siguesInteresado.text` and a button to `forms.volunteer`, `target="_blank"`, `rel="noopener noreferrer"`), then the "Conoce nuestro día a día" Instagram button and the TikTok button (both `target="_blank"`, `rel="noopener noreferrer"`) and the optional Instagram feed.
- `renderFaq.js`: renders `faq.html` (FAQ_Page, Requirement 25): an `<h1>` and, for each FAQ_Entry in order, `<details class="faq-item"><summary>{question}</summary><div>{answer paragraphs}{links}</div></details>` without the `open` attribute, so every entry starts collapsed. Native `<details>`/`<summary>` give keyboard operation (Enter/Space) and the expanded state to assistive technologies without any script. The answer text is escaped; blank lines split it into paragraphs. Each optional link is an anchor to an https URL with `target="_blank"` and `rel="noopener noreferrer"`.
- `renderDogPage.js`: renders `dogs/{slug}.html`: name, "En el refugio desde {arrivalYear}", breed (Raza), sex, age in years (only when `dog.age` is present), size, description (for example "le encanta jugar" or "necesita ser hijo único"), photos (with more than one photo: gallery container with all photos and previous/next controls; with exactly one photo: a single static `<img>` with no gallery container, controls or viewer; Requirements 15.4, 15.7), `<video controls preload="metadata" playsinline>` per video with `<source type>` (mp4/webm only), optional Instagram iframe, "Cuéntame más" mailto button (gender-aware label, To `ppp.sensesostre@gmail.com` only, subject `Quiero saber más de {name}`, no bcc), "Quiero adoptar" button (links to the Adoption_Form_URL, new tab), link back to the Catalog. The Dog_Card also shows the age ("8 años") in its details when the dog has one.
- External links (`target="_blank"` and any link to another origin) always carry `rel="noopener noreferrer"`.

Content Security Policy generated by `layout.js` (meta element; GitHub Pages cannot set HTTP headers, so directives unsupported in meta such as `frame-ancestors` are not used):

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self';
font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none';
frame-src 'none'                      (pages without an embed)
frame-src https://www.instagram.com   (only pages that render an Instagram iframe)
frame-src https://docs.google.com     (only adopta.html, when it renders the Google Form iframe)
```

`frame-src` lists exactly the origins of the embeds rendered on that page, so a page with both an Instagram iframe and the Google Form iframe cannot occur (only `adopta.html` embeds the form, and it has no Instagram iframe).

No inline `<script>`, `<style>` or `style=""` attributes are generated. Instagram embeds use `<iframe src="https://www.instagram.com/{type}/{id}/embed" sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="no-referrer" loading="lazy">` instead of Instagram's `embed.js`, so no third-party script runs in the page context. The Google Form iframe on `adopta.html` is the only other embed and follows the same rule (sandbox, no-referrer, no third-party script in the page context).

### 13. Placeholder_Config (`config/placeholders.json` + `src/config/placeholders.js`)

A repository-tracked JSON file with a JSON Schema. It holds no credentials. The public email addresses are not secrets. It holds no section copy: every visible text is referenced by a text key (`titleKey`, `textKey`, `labelKey`, `itemsKey`) resolved against the Content_Config (component 13b). Short fixed labels that are part of the structure (merch button labels, "Ven al refugio", the wish list link label) stay in this file. The former `about` and `adoptionSteps` entries moved to the Content_Config.

```json
{
  "navLabels": { "whoWeAre": "Nuestra manada", "dogs": "Nuestros besties", "adoption": "Adóptame", "help": "Ayúdanos", "faq": "FAQ" },
  "contact": {
    "email": "ppp.sensesostre@gmail.com",
    "adoption": { "to": ["adopciones.ass@gmail.com"], "bcc": ["ppp.sensesostre@gmail.com"] }
  },
  "instagram": { "url": "https://instagram.com/PLACEHOLDER", "embedsEnabled": false },
  "tiktok": { "url": "https://www.tiktok.com/@PLACEHOLDER" },
  "forms": {
    "adoption": "https://docs.google.com/forms/d/e/1FAIpQLSeNMTdeKhqDPrkiwBxdttGKsJVA_0pEEgzQ3N3pS_KOaM0PUA/viewform?c=0&w=1&pli=1",
    "foster": "https://forms.google.com/PLACEHOLDER_FOSTER",
    "volunteer": "https://forms.gle/1dnnH9YYvGz8Ch7y8"
  },
  "amazonWishlist": { "url": "https://www.amazon.es/hz/wishlist/ls/1NMRGCHD5OHNP/ref=hz_ls_biz_ex" },
  "helpBlocks": [
    {
      "type": "acoge", "titleKey": "help.acoge.title", "textKey": "help.acoge.text",
      "links": [{ "labelKey": "help.acoge.formLabel", "urlFrom": "forms.foster" }]
    },
    {
      "type": "links", "titleKey": "help.adopta.title", "textKey": "help.adopta.text",
      "links": [{ "labelKey": "help.adopta.label", "page": "adopta.html" }]
    },
    {
      "type": "donate", "titleKey": "help.dona.title", "textKey": "help.dona.text",
      "subBlocks": [
        { "type": "bizum", "titleKey": "help.dona.bizum.title", "textKey": "help.dona.bizum.text" },
        { "type": "bank", "titleKey": "help.dona.bank.title", "textKey": "help.dona.bank.text" },
        { "type": "material", "titleKey": "help.dona.material.title", "textKey": "help.dona.material.text", "itemsKey": "help.dona.material.items" }
      ]
    },
    {
      "type": "merch", "titleKey": "help.merch.title", "textKey": "help.merch.text",
      "links": [
        { "label": "Calendario", "url": "https://example.org/PLACEHOLDER_MERCH_CALENDARIO" },
        { "label": "Tote bag", "url": "https://example.org/PLACEHOLDER_MERCH_TOTE" },
        { "label": "Sudadera", "url": "https://example.org/PLACEHOLDER_MERCH_SUDADERA" }
      ]
    },
    {
      "type": "links", "titleKey": "help.wishlist.title", "textKey": "help.wishlist.text",
      "links": [{ "label": "Lista de deseos de Animals Sense Sostre", "urlFrom": "amazonWishlist.url" }]
    },
    {
      "type": "links", "titleKey": "help.venAAyudar.title", "textKey": "help.venAAyudar.text",
      "links": [{ "label": "Ven al refugio", "urlFrom": "forms.volunteer" }]
    }
  ],
  "donations": {
    "bizum": {
      "url": "https://example.org/PLACEHOLDER_BIZUM",
      "identifier": "000 000 000 (placeholder)",
      "concept": "Donativo PPP Sense Sostre"
    },
    "bank": {
      "iban": "ES00 0000 0000 0000 0000 0000 (placeholder)",
      "beneficiary": "Beneficiario de ejemplo (placeholder)",
      "concept": "Donativo PPP Sense Sostre",
      "privacyNote": "El repositorio es público: solo se pueden guardar aquí datos públicos de la cuenta de la organización."
    }
  },
  "logoPath": "assets/placeholder-logo.svg"
}
```

Bizum has no universal public web URL, so `donations.bizum.url` is optional (the key may be omitted or empty). `identifier` (phone number or ONG donation code) and `concept` are required text values.

Data privacy note: the real Bizum number or ONG code is a personal or organisation data item. The user must confirm it before publishing, and because the repository is public, only identifiers intended to be public may be committed to `config/placeholders.json`. The default file keeps placeholder values.

Bank data and help blocks:

- `helpBlocks` is the ordered, non-exhaustive list of Help_Blocks (Requirement 14.2, 14.13, 14.32). Each top-level block has `type` (`acoge`, `donate`, `merch` or `links`), `titleKey`, `textKey` and, for `acoge`, `merch` and `links`, a `links` array whose items are `{ label | labelKey, url }`, `{ label | labelKey, urlFrom }` (`urlFrom` names another config field, for example `forms.volunteer` or `amazonWishlist.url`, resolved at load time before URL validation) or `{ label | labelKey, page }` (an Internal_Page_Link validated by `isInternalPageLink`). The `donate` block has an ordered `subBlocks` array of `bizum`, `bank` and `material` items. The renderer iterates the arrays in order, so adding, removing or reordering a block is a pure configuration change. The `bizum` and `bank` sub-blocks read their values from `donations.bizum` and `donations.bank`; the `material` sub-block reads its item list from the Content_Config (`itemsKey`).
- The merch block links are the three buttons Calendario, Tote bag and Sudadera (placeholder https URLs until the user provides the real ones).
- Bank data privacy: `donations.bank.privacyNote` documents that, because the repository is public, only public data of the organisation account may be committed. The IBAN is validated at build time (see `isValidIban`): a value containing "placeholder" (case-insensitive) is accepted as is, anything else must be a valid IBAN or the build fails with a `ConfigError` naming `donations.bank.iban`. Decision: ES IBANs must be "ES" + 22 digits and pass the mod-97 checksum; other countries use the generic structure and the mod-97 checksum.
- Adoption addresses: `contact.adoption.to` has at least one address and `contact.adoption.bcc` has at least one address. Contact_Email (`contact.email`) stays `ppp.sensesostre@gmail.com`.
- Real values (no longer placeholders): the adoption form URL, the volunteering form URL `https://forms.gle/1dnnH9YYvGz8Ch7y8` (used by the "¿Sigues interesado?" button of `manada.html` and the "Ven al refugio" button of the Ven a ayudar block) and the Amazon wish list URL `https://www.amazon.es/hz/wishlist/ls/1NMRGCHD5OHNP/ref=hz_ls_biz_ex`. Both new values follow the https policy like every other URL. The fostering form URL stays a placeholder until provided.

Schema rules: `navLabels` has exactly the five keys `whoWeAre`, `dogs`, `adoption`, `help`, `faq`; `donations.bizum.identifier` and `donations.bizum.concept` are non-empty strings; `donations.bizum.url`, only when present and non-empty, must pass `isAllowedHttpsUrl`; `donations.bank.iban`, `beneficiary` and `concept` are non-empty strings; `contact.adoption.to` and `contact.adoption.bcc` each have at least one item; `helpBlocks` is a non-empty array whose items have a known `type`, a `titleKey` and, for `acoge`, `merch` and `links` blocks, at least one link; a `donate` block has a non-empty `subBlocks` array of known sub-types; the `merch` block has exactly the three links Calendario, Tote bag and Sudadera; each link has exactly one of `url`, `urlFrom` or `page`; every URL field, including every external Help_Block link, `tiktok.url`, `forms.volunteer`, `amazonWishlist.url` and the adoption form URL, passes `assertConfigUrls` (https only, naming the offending field, for example `helpBlocks[3].links[2].url`); every `page` passes `isInternalPageLink`. The adoption Google Form routing to the two addresses is configured in Google Forms, outside the site.

The renderer passes configured values through verbatim (escaped for text, attribute-escaped for URLs) with no branching on "placeholder vs real" values (Requirements 7.3, 8.3, 9.3, 14.3).

### 13b. Content_Config (`config/content.json` + `src/config/content.js`)

Decision: the section copy lives in a separate file `config/content.json` (part of the Placeholder_Config) rather than inside `config/placeholders.json` (rationale in the Overview). The AI writes every text as Spanish draft copy during development (task 7.4): short, direct and touching, with the dogs as protagonists. Every text starts with `status: "borrador"`; the user switches it to `"revisado"` after review, without touching code.

```json
{
  "home": {
    "headline": { "text": "Ellos no eligieron empezar de cero. Tú puedes elegir ser su final feliz.", "status": "borrador" },
    "cta": { "text": "Conoce a nuestros besties", "status": "borrador" },
    "heroAlt": { "text": "Perros de PPP Sense Sostre esperando una familia", "status": "borrador" }
  },
  "manada": {
    "queHacemos": { "text": "…", "status": "borrador" },
    "teUnes": {
      "intro": { "text": "…", "status": "borrador" },
      "requirements": [
        { "text": "Ser mayor de edad", "status": "borrador" },
        { "text": "…", "status": "borrador" }
      ]
    },
    "siguesInteresado": {
      "text": { "text": "…", "status": "borrador" },
      "button": { "text": "Quiero ser voluntario/a", "status": "borrador" }
    }
  },
  "adoptionSteps": [
    { "title": { "text": "…", "status": "borrador" }, "description": { "text": "…", "status": "borrador" } }
  ],
  "help": {
    "acoge": { "title": { "text": "Acoge", "status": "borrador" }, "text": { "text": "…", "status": "borrador" }, "formLabel": { "text": "Formulario de acogida", "status": "borrador" } },
    "dona": {
      "material": {
        "title": { "text": "Material", "status": "borrador" },
        "text": { "text": "…", "status": "borrador" },
        "items": [ { "text": "Pienso para perros adultos", "status": "borrador" } ]
      }
    },
    "merch": { "title": { "text": "Llévate nuestro merch", "status": "borrador" } }
  },
  "faq": [
    {
      "question": { "text": "¿Qué significa PPP?", "status": "borrador" },
      "answer": { "text": "…", "status": "borrador" },
      "links": []
    }
  ],
  "footer": { "text": { "text": "…", "status": "borrador" } }
}
```

(The example is abbreviated with "…"; the full set of keys is the `PAGE_TEXT_KEYS` list below. Fixed titles required by the requirements, such as "Llévate nuestro merch", "Lista de deseos de Animals Sense Sostre" and "Ven a ayudar", are Content_Entries whose default value is that exact title.)

- A Content_Entry is any object of shape `{ text: string, status: 'borrador' | 'revisado' }`. Text keys are dot paths (`home.headline`, `help.dona.material.items`); list-valued keys (`manada.teUnes.requirements`, `help.dona.material.items`, `adoptionSteps`, `faq`) hold arrays.
- `src/content/pageTextKeys.js` declares `PAGE_TEXT_KEYS`: for each page (`index.html`, `manada.html`, `perros.html`, `adopta.html`, `ayuda.html`, `faq.html`, `dogs/*` and the shared layout) the text keys it renders, including every `titleKey`/`textKey`/`labelKey`/`itemsKey` referenced by `helpBlocks`. Renderers read texts only through `t(content, key)` with keys from this list.
- `assertContentKeys(content, pageTextKeys)`: collects every key that does not resolve to a Content_Entry (or to a non-empty array for list keys) and throws one `ConfigError` naming each missing key with its page, for example `Missing text key(s): home.headline (index.html), help.acoge.text (ayuda.html)` (Requirement 26.4).
- `collectEntries(content)`: walks the whole file and returns `[{ key, status }]`; any entry whose `status` is missing or not `borrador`/`revisado` makes `assertContentStatuses` throw a `ConfigError` naming the key (Requirement 26.3).
- `countDrafts(content)`: number of entries with `status === 'borrador'`. The generator adds it to the summary and records one `draft-content` warning when it is greater than 0 (Requirement 11.3); this never fails the build.
- FAQ schema: `faq` has at least one item; each has a non-empty `question.text` and `answer.text` (otherwise `ConfigError` naming `faq[i].question` or `faq[i].answer`) and an optional `links` array of `{ label, url }` validated by `assertConfigUrls` (field `faq[i].links[j].url`).
- Initial FAQ_Entries (drafts, in order): "¿Qué significa PPP?"; "¿Qué licencia necesito para adoptar un PPP?"; "¿Qué exige la ley a quien convive con un PPP?" (licencia administrativa, seguro de responsabilidad civil, inscripción en el registro municipal, bozal y correa en espacios públicos); "Consejos para convivir con un PPP".
- Length guidelines for the initial drafts (Requirement 26.7): headline at most 90 characters, FAQ answers at most 900, every other paragraph at most 400. Checked by a unit test on the default file, not enforced at build time, so the user can write longer texts later.

### Legal and content review notes (out of scope for code)

- Volunteers: before publishing the Who_We_Are page and the volunteering calls to action, the user must check the legal responsibility and liability of Animals Sense Sostre towards volunteers (for example insurance coverage for volunteers, minimum age, data protection consent for publishing volunteer photos and names). The code does not model this; the setup checklist (task 11.6) lists it.
- FAQ legal content: the FAQ answers about the Spanish PPP law are AI drafts. The shelter must review them before publishing, because the law can change and regional and municipal rules vary. The drafts should invite visitors to check with their town hall. The setup checklist lists this review.
- Draft copy: every text marked `borrador` should be reviewed by the user; the build summary shows how many remain.

### 14. Client-side script (`src/client/app.js`, copied to `dist/app.js`)

- Catalog page: reads `data-*` attributes of the Dog_Cards into a list, applies `applyFilters` on every Filter_Panel change and toggles the `hidden` attribute of the cards without a network request or navigation (Requirement 6.8); shows the "no dogs found" message when nothing matches.
- Dog_Page gallery: keyboard-operable previous/next, cycling through every photo (Requirement 15.4). The script initializes the gallery only when the page contains the gallery container, which the renderer emits only for dogs with more than one photo; a Dog_Page with exactly one photo is a static image with no controls or viewer (Requirement 15.7).
- Copy buttons: the "Copiar" buttons of the Bizum block and the bank transfer block copy the Bizum_Identifier or the IBAN (the text named by the button's `data-copy-target`) with `navigator.clipboard.writeText` and confirm with a short Spanish message; the values stay selectable text, so the blocks work without the script (Requirements 14.8, 14.9, 14.18, 14.19).
- Instagram embed fallback: a load timeout hides only the embed container and leaves the rest of the page and the Instagram link intact (Requirements 9.7, 17.9).
- Menu_Button (every page): below 768px (`matchMedia('(max-width: 767px)')`) the script hides the nav on load, and each activation of the Menu_Button toggles the nav and `aria-expanded`; Escape closes the open menu and returns focus to the button. From 768px up the nav is always shown and the button is hidden by CSS (Requirements 12.6 to 12.8).
- Hero_Carousel (Front_Page, only when the controls group exists, so one or zero photos stay static; Requirement 23): the DOM wiring uses a pure state module `src/client/carousel.js`:

```javascript
// Pure, browser-compatible ES module, tested with fast-check.
// state: { index, count, paused, reducedMotion, hovered, focused }
function next(state)      { /* index = (index + 1) % count */ }
function previous(state)  { /* index = (index - 1 + count) % count */ }
function togglePause(state) { /* paused = !paused */ }
// True only when autoplay may advance: count > 1 && !reducedMotion && !paused && !hovered && !focused.
function shouldAutoplay(state) { /* ... */ }
const AUTOPLAY_MS = 6000;
```

  The script reads `prefers-reduced-motion: reduce` with `matchMedia` (and listens for changes), sets a 6-second timer that calls `next` only while `shouldAutoplay` is true, pauses on `focusin`/`pointerenter` and resumes on `focusout`/`pointerleave`, toggles the pause button text and `aria-label` between "Pausar" and "Reanudar", shows the current slide by toggling `hidden`, and updates the live status "Foto {n} de {N}". With reduced motion there is no timer at all and slides change only through "Anterior"/"Siguiente". Slide changes use no animation when reduced motion is set (CSS `@media (prefers-reduced-motion: reduce)`).
- FAQ accordion: no script; native `<details>`/`<summary>`.
- No `innerHTML` with data, no `eval`, no inline handlers (compatible with the CSP).

#### Styles (`src/client/styles.css`, copied to `dist/styles.css`)

The stylesheet implements the chosen Style_Option within the Style_Direction (black and white interface, photos in colour; Requirements 10.6, 10.7, 10.8, 21.6, 21.7):

- All UI colours (backgrounds, text, borders, buttons, icons, focus outlines) are declared as black, white or neutral greys (`#RRGGBB` with equal channels, or `rgb`/`hsl` with zero saturation). Colours are declared once as CSS custom properties, so the palette is a short, auditable list.
- No `filter`, `backdrop-filter` or `mix-blend-mode` declaration targets `img`, `video`, `.dog-card` images or the gallery, so photos and videos keep their real colours. No overlay with partial opacity washes out a photo.
- Each text and background pair in the custom properties meets at least 4.5:1 contrast for normal text (WCAG 2.1 AA). Large text and UI boundaries follow the same pairs.
- Focus styles stay visible in black or white against the local background.
- The SVG placeholder logo, placeholder dog and placeholder hero image use only the Monochrome_Palette.
- Header: Brand_Link on the left, Navigation_Bar on the right from 768px; below 768px the Menu_Button replaces the inline nav. Hero_Carousel slides and the volunteer grid follow the same no-filter rule as dog photos. The FAQ `<summary>` shows a visible focus outline and a monochrome open/closed marker.

### 15. Warnings & Summary Reporter (`src/report/warnings.js`, `src/report/summary.js`, `src/report/redact.js`)

```javascript
// warning.type: 'missing-name' | 'unmatched-folder' | 'no-photos' | 'large-video'
//             | 'video-skipped' | 'skipped-file' | 'corrupt-image' | 'loose-file' | 'nested-folder'
//             | 'invalid-instagram-url' | 'invalid-folder-name' | 'invalid-age' | 'site-size'
//             | 'hero-empty' | 'volunteers-empty' | 'draft-content'
// For skipped-file warnings with reason 'heic-unsupported' or 'mov-unsupported' the message also carries the
// actionable hint (export as JPEG / MP4 or set iPhone Camera > Formats > 'Más compatible').
// For skipped-file warnings from the Hero_Folder or Volunteers_Folder with reason 'images-only' the message
// states that the folder accepts only photos. Their subject is the folder label ('hero' or 'voluntarios').
// 'draft-content' carries the number of Content_Entries still in "borrador".
function formatWarning(warning) { /* always contains warning.subject (and rowNumber/fileName/size/count when present) */ }

function buildSummary(dogCount, photoCount, videoCount, warningCount, draftCount) {
  return `Dogs published: ${dogCount}. Photos downloaded: ${photoCount}. Videos downloaded: ${videoCount}. Warnings: ${warningCount}. Textos en borrador: ${draftCount}.`;
}

function redact(line, secrets) { /* replaces every raw secret value */ }
```

After the summary line, the generator repeats every warning (including the actionable HEIC and MOV hints) as a "Warnings" list, and writes the same list to the GitHub Actions job summary (`$GITHUB_STEP_SUMMARY`) when available, so volunteers see it without opening the raw log (Requirement 4.16). All output goes through `redact` before `console.log`/`console.warn`.

### 16. Build_Workflow (`.github/workflows/build.yml`)

```yaml
on:
  workflow_dispatch:
    inputs:
      period:
        description: "Period YYYYMM (4-digit year + month 01-12), e.g. 202612"
        required: true

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@<full-commit-sha>        # pinned by SHA (comment with version)
      - uses: actions/setup-node@<full-commit-sha>
        with:
          node-version: "22"                           # Node.js 22 LTS; deps require >= 22.12
      - run: npm ci
      - run: node src/index.js
        env:
          PERIOD: ${{ inputs.period }}   # never interpolated inside the script
          GOOGLE_SERVICE_ACCOUNT_KEY: ${{ secrets.GOOGLE_SERVICE_ACCOUNT_KEY }}
          GOOGLE_SHEET_ID: ${{ secrets.GOOGLE_SHEET_ID }}
          GOOGLE_PICTURES_FOLDER_ID: ${{ secrets.GOOGLE_PICTURES_FOLDER_ID }}
          GOOGLE_HERO_FOLDER_ID: ${{ secrets.GOOGLE_HERO_FOLDER_ID }}
          GOOGLE_VOLUNTEERS_FOLDER_ID: ${{ secrets.GOOGLE_VOLUNTEERS_FOLDER_ID }}
      - uses: actions/upload-pages-artifact@<full-commit-sha>
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@<full-commit-sha>
```

`deploy` runs only if `build` succeeds, so a failing generator leaves the published site untouched (Requirement 1.6). Passing the input through an environment variable avoids script injection through a crafted folder name; the generator validates it with `validatePeriod` before use. The `<full-commit-sha>` values are resolved when the workflow is implemented.

## Data Models

```typescript
interface Dog {
  id: string;                    // normalized name, join key
  slug: string;                  // Dog_Slug, unique, used for dogs/{slug}.html and file names
  name: string;
  sex: 'macho' | 'hembra';       // normalized; any other value fails the build
  age: number | null;            // optional Edad, non-negative integer years; null when absent or invalid
  size: string;
  breed: string;                 // Raza (required header)
  arrivalYear: number;           // Año de llegada, 1990 <= year <= Build_Year, always present and valid
  timeRange: '<1y' | '1-2y' | '3-5y' | '>5y';  // always present, from Build_Year - arrivalYear
  description: string;
  instagramPostUrl: string | null; // validated; null when absent or invalid
  photos: Photo[];               // empty array => placeholder image
  videos: Video[];
}

interface Photo {
  path: string;                  // largest variant, relative to dist/
  width: number;
  height: number;
  variants: { width: number; path: string }[];  // ascending widths, for srcset
}

interface Video {
  path: string;                  // dist/videos/{slug}-{n}.mp4|webm
  mimeType: 'video/mp4' | 'video/webm';
  sizeBytes: number;
}

type Warning =
  | { type: 'missing-name'; rowNumber: number }
  | { type: 'unmatched-folder'; folderName: string }
  | { type: 'no-photos'; dogName: string }
  | { type: 'large-video'; dogName: string; fileName: string; sizeBytes: number }
  | { type: 'video-skipped'; dogName: string; fileName: string; sizeBytes: number }
  | { type: 'skipped-file'; dogName: string; fileName: string; reason: string }   // outside allowlist, mismatch, heic
  | { type: 'corrupt-image'; dogName: string; fileName: string }                  // failed sharp decoding
  | { type: 'loose-file'; fileName: string }                                      // file directly in the Pictures_Folder
  | { type: 'invalid-folder-name'; folderName: string }                           // pictures folder not matching YYYYMM_<name>
  | { type: 'invalid-age'; rowNumber: number; dogName: string; rawValue: string } // Edad not a non-negative integer
  | { type: 'nested-folder'; dogName: string; folderName: string }
  | { type: 'invalid-instagram-url'; dogName: string }
  | { type: 'site-size'; totalBytes: number }
  | { type: 'hero-empty' }                                                        // no accepted Hero_Photo
  | { type: 'volunteers-empty' }                                                  // no accepted Volunteer_Photo
  | { type: 'draft-content'; count: number };                                     // Content_Entries still "borrador"

interface SitePhoto extends Photo {
  caption: string;               // Volunteer_Caption ('' when none); unused for Hero_Photos
}

interface InvalidRow { rowNumber: number; name: string; rawValue: string }   // invalid Año de llegada or Sexo rows

interface PlaceholderConfig {
  navLabels: { whoWeAre: string; dogs: string; adoption: string; help: string; faq: string };
  contact: { email: string; adoption: { to: string[]; bcc: string[] } };
  instagram: { url: string; embedsEnabled: boolean };
  tiktok: { url: string };
  forms: { adoption: string; foster: string; volunteer: string };   // adoption and volunteer are real values
  amazonWishlist: { url: string };                                  // real Amazon_Wishlist_URL
  helpBlocks: HelpBlock[];                                          // ordered, non-exhaustive
  donations: {
    bizum: { url?: string; identifier: string; concept: string };
    bank: { iban: string; beneficiary: string; concept: string; privacyNote: string };
  };
  logoPath: string;
}

type HelpLink =
  ({ label: string } | { labelKey: string }) &
  ({ url: string } | { urlFrom: string } | { page: 'index.html' | 'manada.html' | 'perros.html' | 'adopta.html' | 'ayuda.html' | 'faq.html' });

interface HelpBlock {
  type: 'acoge' | 'donate' | 'merch' | 'links';
  titleKey: string;              // Content_Config text keys
  textKey: string;
  links?: HelpLink[];            // acoge, merch and links blocks; external links https only
  subBlocks?: HelpSubBlock[];    // donate block only, ordered
}

interface HelpSubBlock {
  type: 'bizum' | 'bank' | 'material';
  titleKey: string;
  textKey: string;
  itemsKey?: string;             // material only: list of Material_Items
}

interface ContentEntry { text: string; status: 'borrador' | 'revisado' }

interface FaqEntry {
  question: ContentEntry;
  answer: ContentEntry;
  links?: { label: string; url: string }[];   // https only
}

interface ContentConfig {
  home: { headline: ContentEntry; cta: ContentEntry; heroAlt: ContentEntry };
  manada: {
    queHacemos: ContentEntry;
    teUnes: { intro: ContentEntry; requirements: ContentEntry[] };
    siguesInteresado: { text: ContentEntry; button: ContentEntry };
  };
  adoptionSteps: { title: ContentEntry; description: ContentEntry }[];   // 1..5
  help: Record<string, unknown>;     // nested Content_Entries referenced by helpBlocks keys
  faq: FaqEntry[];                   // ordered, at least 1
  footer: { text: ContentEntry };
}

interface BuildSummary {
  dogsPublished: number;
  photosDownloaded: number;
  videosDownloaded: number;
  warningCount: number;
  draftCount: number;            // Content_Entries with status "borrador"
}
```

## Error Handling

| Failure | Where detected | Behavior |
|---|---|---|
| Missing required GitHub Secret (including `GOOGLE_HERO_FOLDER_ID` and `GOOGLE_VOLUNTEERS_FOLDER_ID`) | `loadSecrets` at startup | `ConfigError` naming the missing secret(s); exit 1; Pages unchanged. |
| Invalid `PERIOD` pattern | `validatePeriod` | `ValidationError` with the expected pattern YYYYMM; exit 1. |
| Non-https or malformed URL in Placeholder_Config (including Help_Block links, merch buttons, wish list, TikTok) | `assertConfigUrls` | `ConfigError` naming the offending field; exit 1. |
| Invalid IBAN that is not a placeholder | `assertBankConfig` | `ConfigError` naming `donations.bank.iban`; exit 1. |
| No folder of the requested period in the Pictures_Folder | `selectPeriodFolders` | `FolderNotFoundError` containing the Period; exit 1; no download starts. |
| Folder of another period in the Pictures_Folder | `selectPeriodFolders` | Ignored silently (no warning). |
| Folder in the Pictures_Folder not matching `YYYYMM_<name>` | `selectPeriodFolders` | Ignored; `invalid-folder-name` warning naming the folder. |
| Required Sheet header missing | `parseDogRows` (header check) | `InvalidDogDataError` naming every missing header; exit 1; no Drive download starts. |
| Missing or invalid Sexo (row with a name) | `parseDogRows` (after all rows) | `InvalidDogDataError` listing row number, name and raw value of every offender; exit 1. |
| Invalid Edad | `parseDogRows` | Value ignored; `invalid-age` warning with row number and dog. |
| Missing Viewer access of the service account | Sheets or Drive call | `SheetReadError` or Drive error with a descriptive message (never including credentials); exit 1. |
| Data_Sheet unreadable | `sheetsClient.readDogSheet` | Wrapped as `SheetReadError`; exit 1. |
| Row missing name | `parseDogRows` | Row skipped; `missing-name` warning with row number. |
| **Missing or invalid Año de llegada** (row with a name; not 4 digits, before 1990 or after Build_Year) | `parseDogRows` (after all rows) | `InvalidDogDataError` listing row number, name and raw value of every offender; exit 1; no Drive download starts; Pages unchanged. |
| Content_Entry with missing or unknown `status` | `assertContentStatuses` | `ConfigError` naming the text key; exit 1. |
| Text key required by a page missing from the Content_Config | `assertContentKeys` | `ConfigError` naming every missing key and its page; exit 1. |
| FAQ_Entry with empty question or answer | Content_Config schema | `ConfigError` naming `faq[i].question` or `faq[i].answer`; exit 1. |
| Non-https FAQ link | `assertConfigUrls` | `ConfigError` naming `faq[i].links[j].url`; exit 1. |
| Help_Block internal link outside the fixed page list | `isInternalPageLink` | `ConfigError` naming the field, for example `helpBlocks[1].links[0].page`; exit 1. |
| Content_Entries still in "borrador" | `countDrafts` after loading | One `draft-content` warning with the count; the summary shows "Textos en borrador: N"; the build continues. |
| Hero_Folder with no accepted image | site photo pipeline | `hero-empty` warning; Front_Page uses the placeholder hero image without controls. |
| Volunteers_Folder with no accepted image | site photo pipeline | `volunteers-empty` warning; `manada.html` renders without the grid. |
| Video or other non-image file in the Hero_Folder or Volunteers_Folder | `selectImagesOnly` | Skipped before download; `skipped-file` warning naming the folder, the file and the reason (`images-only`, or the `classifyMedia` reason). |
| Drive folder with no matching dog | `matchFoldersToDogs` | `unmatched-folder` warning. |
| Dog without folder or with empty folder | photo pipeline | `photos: []`; `no-photos` warning; placeholder image. |
| Video 50 to 100 MiB | video pipeline | Included; `large-video` warning. |
| Video over 100 MiB | video pipeline | Excluded; `video-skipped` warning. |
| File outside the allowlist, or extension and mimeType disagree, or HEIC, or MOV (includes videos not mp4/webm) | `selectMedia` | Skipped before download; `skipped-file` warning with dog folder, file name and reason. HEIC (`heic-unsupported`) and MOV (`mov-unsupported`) warnings add the action to take: export as JPEG / MP4 or set iPhone Camera > Formats > "Más compatible". Warnings go to the build log and the summary. |
| Image that does not decode as jpeg/png/webp | photo pipeline | Content discarded; `corrupt-image` warning with dog folder and file name. |
| Loose file directly in the Pictures_Folder | `listPicturesEntries` | Ignored, never downloaded; `loose-file` warning. |
| Subfolder inside a Dog_Folder | `selectMedia` | Ignored with its content; `nested-folder` warning. |
| Invalid `Instagram` column value | `parseInstagramPostUrl` | Value ignored; `invalid-instagram-url` warning. |
| Generated site over 900 MiB | after render | `site-size` warning. |
| Generated site over 1 GB | after render | `ConfigError`-style build failure with a message stating the total size and the 1 GB GitHub Pages limit; exit 1; Pages unchanged. |
| Instagram embed fails client-side | `app.js` timeout | Hides only the embed container. |
| Uncaught exception | CLI top-level try/catch | Logged (redacted) to stderr; exit non-zero; `deploy` skipped. |

All thrown errors are `Error` subclasses (`ConfigError`, `ValidationError`, `FolderNotFoundError`, `SheetReadError`, `InvalidDogDataError`) so the top-level handler prints a clean message and exits non-zero.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties tagged **[security]** are security-related and their test tasks are not optional.

### Property 1: Period validation accepts only a 4-digit year followed by a valid month

For any string, `validatePeriod` reports valid if and only if the string consists of exactly 4 digits followed by exactly 2 digits, with the 2-digit part parsing to an integer between 01 and 12 inclusive (so `202612` is valid; `202613`, `20261`, `2026-12`, `fotos_202612` and the empty string are not).

**Validates: Requirements 1.3**

### Property 2: Missing-period error always names the requested period

For any valid Period and any listing of Pictures_Folder entries in which no folder name starts with that Period followed by an underscore (including listings that contain only other periods, non-matching names or loose files), `selectPeriodFolders` throws an error whose message contains that exact Period as a substring. For any listing that contains at least one such folder, it does not throw.

**Validates: Requirements 1.4**

### Property 3: Generated output never contains credential values [security]

For any set of credential-like strings supplied via configuration, after running the Site_Generator (with mocked external APIs) no file written to the output directory contains any of those strings.

**Validates: Requirements 2.2**

### Property 4: Missing-secret detection names exactly the missing secrets [security]

For any subset of the required secret names that is present in the environment (the rest absent or blank), `loadSecrets` throws an error whose message names every secret that is absent, and no secret that is present.

**Validates: Requirements 2.3**

### Property 5: Log redaction never leaks secret values [security]

For any secret value and any log line containing that value, passing the line through the redaction function yields a string that does not contain the raw secret value.

**Validates: Requirements 2.4**

### Property 6: Sheet row parsing preserves valid rows and maps fields correctly

For any header row that contains the required headers Nombre, Sexo, Tamaño, Raza, Año de llegada and Descripción in any order, with any case or accent variation, with any extra columns and optionally Edad and Instagram, and any list of rows where every row has a non-blank Nombre, a Sexo of macho or hembra (any case or accent variation) and a valid Año de llegada (4 digits, from 1990 to the Build_Year), `parseDogRows` produces exactly one `Dog` per row, and each `Dog`'s name, normalized sex, size, breed, arrival year, description, optional Instagram value and optional age equal the values found under the matching header, independent of column position. When Edad is a non-negative integer the dog has that age; when Edad is present but not a non-negative integer, the dog has no age and an `invalid-age` warning naming the row number is produced. For any row whose Nombre is blank or whitespace-only, that row is excluded from the result and a `missing-name` warning identifying its row number is produced instead. For any header row that lacks one or more required headers, `parseDogRows` throws `InvalidDogDataError` whose message names every missing header and no header that is present.

**Validates: Requirements 3.1, 3.2, 3.3, 3.6, 3.7, 3.10, 3.11, 3.13**

### Property 7: Missing or invalid arrival years or Sexo values always fail the build and list every offending row

For any Data_Sheet in which one or more rows with a non-blank name have a missing or invalid Año de llegada (not exactly 4 digits, before 1990 or after the Build_Year), or a Sexo that is not macho or hembra after normalization, `parseDogRows` throws `InvalidDogDataError`, and the error message contains the row number, the dog name and the raw value of every such row and no row number of a valid row. For any Data_Sheet in which every named row has a valid Año de llegada and a valid Sexo, `parseDogRows` does not throw and every resulting `Dog` has an integer `arrivalYear` between 1990 and the Build_Year, a defined `timeRange` and a `sex` equal to `macho` or `hembra`.

**Validates: Requirements 3.4, 3.8, 3.9, 3.12**

### Property 8: Folder-to-dog matching is invariant under case, accent and whitespace changes

For any dog name and any Dog_Folder name of the form `YYYYMM_<variant>` where `<variant>` is derived from the dog name by changing letter case, adding or removing accents, or adding leading/trailing/internal-collapsing whitespace, the matcher pairs that folder with that dog, comparing only the Dog_Name_Part (the text after the first underscore) and never the `YYYYMM_` prefix (for example `202612_roïbos` matches the Sheet value `Roïbos`). For any Dog_Folder whose Dog_Name_Part has no corresponding dog name (under the same normalization), the matcher reports it as unmatched with an `unmatched-folder` warning naming the folder.

**Validates: Requirements 4.2, 4.4**

### Property 9: Downloaded photos are exactly the matched folder's image files

For any dog matched to a Dog_Folder containing a given set of files (as returned by a mocked Drive client), the dog's `photos` after the download step correspond exactly to the Image_Files of that set that decode successfully, in the same count; every other file is absent from the photos.

**Validates: Requirements 4.3**

### Property 10: Valid dogs are always included regardless of photo-matching warnings

For any Data_Sheet of valid rows combined with any arrangement of Dog_Folders (including folders with no matching dog, dogs with no matching folder, and dogs whose folder has zero images), the number of `Dog` objects in the final output equals the number of rows with non-blank names, and every dog with zero resolved photos is assigned the placeholder image at render time with a `no-photos` warning naming it.

**Validates: Requirements 4.5, 4.6**

### Property 11: Image resizing never exceeds the maximum width, preserves aspect ratio and never enlarges

For any input image with a given width and height, the resized output's width is less than or equal to 1600 pixels. If the input width exceeds 1600, the output width equals 1600 and the aspect ratio is preserved within rounding. If the input width is 1600 or less, the output width equals the input width.

**Validates: Requirements 4.7, 19.2**

### Property 12: Rendered catalog contains exactly one card per dog, with photo, name and link to its page

For any list of dogs (including lists of about 40 dogs), rendering the Catalog produces exactly one Dog_Card per dog. Each card contains the dog's escaped name, one main image (the first photo, or the placeholder image when the dog has none) carrying the card's main-photo class, and a link whose `href` equals `dogs/{slug}.html` for that dog.

**Validates: Requirements 4.5, 5.1, 5.2, 5.3**

Note: the former thirteenth property (arrival date DD/MM/YYYY round trip) is removed because the Website no longer stores or formats full dates (user decision: year only). The number is not reused; the arrival year text is covered by Properties 35 and 45.

### Property 14: Every rendered photo has alternative text containing the dog's name

For any dog with any name and any non-negative number of photos, every rendered `<img>` element for that dog's photos (on the Dog_Card and on the Dog_Page) has an `alt` attribute whose text contains the dog's name.

**Validates: Requirements 10.4**

### Property 15: Gallery navigation reaches every photo of a multi-photo Dog_Page and a single-photo Dog_Page has no gallery controls

For any dog with N photos where N is greater than 1, the gallery component exposes N navigable items, and repeatedly invoking "next" from the first item exactly N-1 times reaches every one of the N photos exactly once before returning to the first. For any dog with exactly one photo, the rendered Dog_Page contains that photo as a single static `<img>` and contains no gallery container, previous/next controls or viewer element.

**Validates: Requirements 15.4, 15.7**

### Property 16: Filter options are exactly the distinct values present in the data

For any list of dogs, the computed sex filter options equal the set of distinct `sex` values among those dogs with no extra or missing values, and likewise for size.

**Validates: Requirements 6.2**

### Property 17: Year-based time range bucketing matches the defined boundaries

For any Build_Year and any arrival year with 1990 <= arrivalYear <= Build_Year, with `years = Build_Year - arrivalYear`, `computeTimeRange` returns `<1y` ("Menos de 1 año") when `years` is 0, `1-2y` ("1-2 años") when `years` is 1 or 2, `3-5y` ("3-5 años") when `years` is 3, 4 or 5, and `>5y` ("Más de 5 años") when `years` is 6 or more, including at the exact boundaries 0, 1, 2, 3, 5 and 6. The result depends only on `years` (shifting both years by the same amount never changes it), and every dog falls in exactly one of the four ranges.

**Validates: Requirements 6.3, 6.4**

### Property 18: Filtering returns exactly the dogs matching every selected criterion

For any list of dogs and any selection of sex, size and/or time-range values (including an empty selection), `applyFilters` returns a list containing every dog that matches all non-empty selected criteria and no dog that fails at least one selected criterion; when the selection is empty, the result equals the full input list.

**Validates: Requirements 6.5, 6.6**

### Property 19: Placeholder configuration values pass through to rendered output unchanged

For any string value assigned to a Placeholder_Config text or URL field (navigation labels, Instagram URL, TikTok URL, each form URL, the Amazon wish list URL, logo path) or to the text of any Content_Entry (Front_Page headline and call to action, Who_We_Are texts and volunteer requirements, adoption steps, Help_Block titles and texts, Material_Items, footer text), and for any Draft_Status of that entry, the corresponding rendered element's attribute or text content equals that exact value (HTML-escaped), regardless of whether the value looks like a placeholder, a draft or a reviewed value; list-valued entries are rendered in configuration order; and no generated page contains the Draft_Status values as rendered text or attributes.

**Validates: Requirements 7.3, 8.2, 8.3, 8.9, 9.3, 12.2, 13.2, 14.3, 14.30, 18.5, 26.1, 26.5, 26.6**

### Property 20: Instagram feed visibility follows the embeds-enabled flag

For any boolean value of `embedsEnabled`, the Who_We_Are page includes the embedded Instagram feed element if and only if the flag is true, and the Instagram link is present regardless of the flag's value. A Dog_Page includes the Instagram post iframe if and only if the flag is true and the dog has a valid Instagram post URL.

**Validates: Requirements 9.5, 9.6, 17.7**

### Property 21: Every generated page declares Spanish as its language

For any set of dogs, Hero_Photos and Volunteer_Photos used to generate the site's pages, every generated HTML page (`index.html`, `manada.html`, `perros.html`, `adopta.html`, `ayuda.html`, `faq.html` and every Dog_Page) has an `<html lang="es">` root attribute.

**Validates: Requirements 10.2**

### Property 22: Build summary always reports the exact counts given

For any non-negative counts of dogs published, photos downloaded, videos downloaded, warnings produced and draft texts, the formatted summary string contains all five numbers correctly associated with their labels (the draft count under "Textos en borrador").

**Validates: Requirements 11.1, 11.3**

### Property 23: Warning messages always identify their subject

For any warning of type `missing-name` (with a row number), `unmatched-folder`, `no-photos`, `large-video`, `video-skipped`, `skipped-file`, `corrupt-image`, `loose-file`, `nested-folder`, `invalid-folder-name`, `invalid-age` or `invalid-instagram-url` (each with a name or row number), the formatted warning message contains that row number or name as a substring, and for video, skipped-file, corrupt-image and loose-file warnings also the file name; `skipped-file` warnings also contain the reason. A `skipped-file` warning with reason `heic-unsupported` also contains the hints "JPEG" and "Más compatible"; one with reason `mov-unsupported` also contains the hints "MP4" and "Más compatible"; one with reason `images-only` names the Hero_Folder or Volunteers_Folder label and states that the folder accepts only photos. `hero-empty` and `volunteers-empty` warnings name their folder, and a `draft-content` warning contains its count.

**Validates: Requirements 4.9, 4.10, 4.11, 4.12, 4.13, 4.15, 4.16, 8.12, 11.2, 11.3, 17.3, 17.4, 17.5, 17.8, 23.3, 23.6, 24.3**

### Property 24: Slug generation is valid, deterministic and unique

For any list of dog names (including duplicates and names with accents, symbols or only symbols), `assignSlugs` returns a list of the same length in which every slug matches `^[a-z0-9]+(-[a-z0-9]+)*$`, all slugs are distinct, and calling the function again with the same input returns the same result. For a single name, the slug of any case, accent or whitespace variant of that name is identical.

**Validates: Requirements 15.1, 15.2**

### Property 25: Mailto links are fully percent-encoded [security]

For any dog name (including `&`, `?`, `#`, `%`, spaces, accents, CR/LF and non-ASCII characters) and any To and BCC recipient lists (including addresses with `&`, `?`, `#`, `%`, spaces, commas, CR/LF and non-ASCII characters), every mailto link produced by `buildMailto`, `buildMoreInfoLink`, `buildFosterContactLink` and `buildAdoptionContactLink` contains exactly one `?`, contains `&` only as the separator between the `bcc` and `subject` parameters (at most one `&`), contains no raw whitespace, CR, LF or `#`, and every address and the subject are percent-encoded with `encodeURIComponent` (an address or subject containing `,`, `&` or `?` never splits a parameter). Decoding the `subject` parameter of the dog link yields `Quiero saber más de {name}` exactly. For the Adoption page link (`buildAdoptionContactLink`), decoding the To part and the `bcc` parameter yields the configured Adoption_To and Adoption_Bcc lists in order, and the BCC addresses never appear in the To part. For the Dog_Page link (`buildMoreInfoLink`) and the Acoge link (`buildFosterContactLink`), for any Contact_Email, the decoded To part equals exactly the Contact_Email, `subject` is the only query parameter (no `bcc`, no `cc` and no `&` at all), and the Acoge subject decodes to `Quiero ser casa de acogida`. When the BCC list is empty the `bcc` parameter is omitted.

**Validates: Requirements 13.7, 14.27, 16.1, 16.2, 16.6, 16.8, 20.3**

### Property 26: Gender wording follows the sex field

For any sex value, `moreInfoLabel` returns `Cuéntame más de ella` when the normalized value is `hembra`, `Cuéntame más de él` when it is `macho`, and `Cuéntame más de {name}` otherwise. The result is the same for case, accent and whitespace variants of the same sex value.

**Validates: Requirements 16.3, 16.4, 16.5**

### Property 27: Media classification returns image, video or ignored with a reason, and requires extension and mimeType to agree

For any file with any name, extension case and MIME type, `classifyMedia` returns `image` if and only if the extension is one of `.jpg`, `.jpeg`, `.png`, `.webp` (case-insensitive) and the MIME type is the one paired with that extension; returns `video` if and only if the extension is `.mp4` or `.webm` and the MIME type is `video/mp4` or `video/webm` respectively; and returns `ignored` in every other case. Every result carries a reason: `allowed` for image and video, and for `ignored` one of `extension-not-allowed`, `mimetype-not-allowed`, `type-mismatch`, `heic-unsupported`, `mov-unsupported` or `folder`, chosen so that a `.jpg` with a non-image MIME type yields `type-mismatch` or `mimetype-not-allowed`. `selectMedia` places each file in exactly one of images, videos or warnings, and emits one warning per ignored file.

A file with extension `.mov` or MIME type `video/quicktime` yields `ignored` with reason `mov-unsupported`.

**Validates: Requirements 4.8, 4.9, 4.11, 4.13, 4.15, 17.1, 17.5**

### Property 28: Video size policy follows the thresholds

For any non-negative size in bytes, `videoSizePolicy` returns `include` when the size is at most 50 MiB, `include-with-warning` when the size is above 50 MiB and at most 100 MiB, and `exclude` when the size is above 100 MiB, including at the exact boundaries.

**Validates: Requirements 17.3, 17.4**

### Property 29: Instagram post URLs are accepted only in the exact allowed form [security]

For any string, `parseInstagramPostUrl` returns valid if and only if the string is an `https` URL on host `instagram.com` or `www.instagram.com` with path `/p/{id}`, `/reel/{id}` or `/tv/{id}` (optional trailing slash and query), where `{id}` matches `[A-Za-z0-9_-]+`. When valid, the returned embed URL equals `https://www.instagram.com/{type}/{id}/embed` and contains no part of the original query.

**Validates: Requirements 17.7, 17.8, 20.14**

### Property 30: URL policy accepts only https URLs [security]

For any string, `isAllowedHttpsUrl` returns true if and only if the string parses as an absolute URL with scheme `https` and no embedded credentials. Values using `javascript:`, `data:`, `http:`, `file:` or no scheme are rejected, and `assertConfigUrls` throws a `ConfigError` naming the offending field for any config containing a rejected URL.

**Validates: Requirements 20.5**

### Property 31: HTML escaping neutralizes markup in any context [security]

For any string, `escapeHtml` returns text containing none of the raw characters `<`, `>`, `"` or `'`, and every `&` in the output begins one of the entities produced by the function. Inserting the output into element text or a double-quoted or single-quoted attribute value never changes the surrounding HTML structure. Rendering a dog whose text fields contain `<script>` or `"><img onerror=...>` yields pages in which no such element or attribute exists.

**Validates: Requirements 5.5, 20.2**

### Property 32: Every page declares a restrictive CSP [security]

For any generated page, the page contains a `Content-Security-Policy` meta element whose policy contains `default-src 'none'` or `default-src 'self'`, contains no `unsafe-inline`, `unsafe-eval` or `*` source, and allows `https://www.instagram.com` in `frame-src` if and only if the page renders an Instagram iframe, and allows `https://docs.google.com` in `frame-src` if and only if the page renders the Google Form iframe (only `adopta.html`, and only when the adoption URL is on `docs.google.com/forms/`); otherwise `frame-src` is `'none'`. The Google Form iframe has a `sandbox` attribute limited to `allow-scripts allow-same-origin allow-forms allow-popups` and `referrerpolicy="no-referrer"`. No generated page contains an inline `<script>` body, inline `<style>` element or `style` attribute.

**Validates: Requirements 13.5, 20.11, 20.18**

### Property 33: Every page shows the five-link navigation with the right current page

For any generated page and any five navigation labels in the Placeholder_Config, the Navigation_Bar contains exactly five links in the order `manada.html` (Who_We_Are page), `perros.html` (Catalog), `adopta.html` (Adoption page), `ayuda.html` (How_To_Help page), `faq.html` (FAQ_Page), with the configured labels (defaults "Nuestra manada", "Nuestros besties", "Adóptame", "Ayúdanos", "FAQ"). On a Section_Page exactly one link has `aria-current="page"`, the link of that page; on a Dog_Page exactly one, the Catalog link; on the Front_Page none. The header contains a Menu_Button with `aria-controls` equal to the nav `id` and an `aria-expanded` attribute.

**Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.7, 12.10**

### Property 34: Every page shows brand, contact, Instagram and TikTok elements

For any generated page (including `index.html`, `manada.html` and `faq.html`), the header contains the text "PPP Sense Sostre" and "Animals Sense Sostre", the header contains a Brand_Link whose `href` resolves to `index.html` (relative to the page) and wraps the logo and the Main_Brand, the footer contains "Animals Sense Sostre", and the page contains a mailto link to the Contact_Email. The header contains an Instagram icon link and a TikTok icon link, each with a non-empty accessible name (`aria-label`), pointing to the configured Instagram URL and TikTok_URL; the footer contains labelled buttons with the visible text "Instagram" and "TikTok" pointing to the same URLs. All four links have `target="_blank"` and a `rel` containing `noopener` and `noreferrer`. The Who_We_Are page also contains a button with the text "Conoce nuestro día a día" to the Instagram URL and a TikTok button to the TikTok_URL.

**Validates: Requirements 8.5, 8.6, 8.7, 9.1, 9.4, 12.9, 18.1, 18.2, 18.3, 18.4, 18.6, 18.7, 18.8**

### Property 35: Dog page contains all required content and actions

For any dog, its Dog_Page at `dogs/{slug}.html` contains the dog's escaped name, the text `En el refugio desde {arrivalYear}`, the escaped breed (Raza), sex, size, description, the age in years if and only if the dog has an age, one image element per photo, one `<video controls>` element per included video, the "Cuéntame más" mailto link with the gender-aware label addressed To the Contact_Email only (no `bcc` parameter), the "Quiero adoptar" link whose `href` equals the Adoption_Form_URL with `target="_blank"`, and a link back to the Catalog. The page contains no `DD/MM/YYYY` date. The Dog_Card shows the age in its details under the same condition. Gallery controls appear only when the dog has more than one photo; a dog with exactly one photo yields a static image without gallery controls or viewer.

**Validates: Requirements 5.4, 5.6, 15.3, 15.5, 15.6, 15.7, 16.1, 16.7, 16.8, 17.2**

### Property 36: Image variants never exceed the photo and always include the full size

For any photo width between 1 and 1600, `planImageVariants` returns a strictly ascending list of unique widths, each at most the photo width, whose last element equals the photo width and whose other elements are values of 400, 800, 1200 and 1600 smaller than the photo width. The rendered `srcset` of the photo lists exactly these widths.

**Validates: Requirements 19.3, 19.4**

### Property 37: Output paths are generated and confined to the output directory [security]

For any dog names and any Drive file names (including `..`, path separators, absolute paths and reserved characters), every output file path produced by the photo and video pipelines matches `^(images|videos)/{slug}-\d+(-\d+)?\.(jpg|mp4|webm)$` with the dog's slug, every output file path produced by the site photo pipeline matches `^images/(hero|voluntario)-\d+-\d+\.jpg$`, no path contains any part of the Drive file name, and every path resolves inside the output directory.

**Validates: Requirements 20.12, 20.21, 24.7**

### Property 38: Internal links and assets resolve

For any generated site (any dogs, any number of Hero_Photos and Volunteer_Photos including zero), the output directory contains exactly the top-level pages `index.html`, `manada.html`, `perros.html`, `adopta.html`, `ayuda.html` and `faq.html` plus one Dog_Page per dog, and every relative `href`, `src` and `srcset` URL in every page (Navigation_Bar links, Brand_Link, the Front_Page call to action, Internal_Page_Links of the Help_Blocks, hero, volunteer and dog images, placeholders) resolves to a file that exists in the output directory, from both top-level pages and `dogs/` pages.

**Validates: Requirements 5.3, 8.1, 12.5, 12.9, 14.28, 15.1, 23.1, 25.1**

### Property 39: Links that open a new tab or leave the site carry noopener noreferrer [security]

For any generated page, every anchor with `target="_blank"` and every anchor whose `href` has a different origin than the site has a `rel` attribute containing both `noopener` and `noreferrer`.

**Validates: Requirements 7.4, 8.7, 8.10, 13.4, 13.6, 14.17, 14.26, 18.8, 20.4, 25.6**

### Property 40: The media allowlist never accepts a non-allowed extension or mimeType [security]

For any file name (any extension or none, double extensions such as `a.jpg.exe`, trailing dots or spaces, mixed case, path separators) and any MIME type string, `classifyMedia` returns `image` or `video` only if the final extension is one of `jpg`, `jpeg`, `png`, `webp`, `mp4`, `webm` AND the MIME type is exactly the one paired with that extension; in particular any file with an extension such as `pdf`, `docx`, `txt`, `zip`, `exe`, `svg`, `html`, `heic` or `mov`, or with a MIME type outside the five allowed types, is never accepted, whatever the other value is, and a `.mov` file is ignored with reason `mov-unsupported`. For any set of Drive entries (including folders and non-allowlisted files), the files that the pipelines download are exactly those returned in `images` or `videos` by `selectMedia`: a mocked Drive client records no `downloadFile` call for any other entry, and no output file is produced for it. For any listing of the Hero_Folder or the Volunteers_Folder, `selectImagesOnly` returns only entries that `classifyMedia` classifies as `image`; allowed videos are ignored with reason `images-only`, every other entry keeps its `classifyMedia` reason, each ignored entry yields exactly one warning, and only the returned images are ever downloaded.

**Validates: Requirements 4.8, 4.9, 4.11, 4.15, 20.15, 20.16, 23.2, 23.3, 24.2, 24.3**

### Property 41: Bizum values pass through unchanged and escaped, and the donation link carries safe attributes [security]

For any strings used as `donations.bizum.identifier` and `donations.bizum.concept` (including `<`, `>`, `"`, `'`, `&` and non-ASCII characters), the rendered How_To_Help page shows each value as text equal to the HTML-escaped input, and the page contains no element or attribute created by the input. The donation link exists if and only if `donations.bizum.url` is present and non-empty; when it exists, its `href` equals the escaped URL, its `target` is `_blank` and its `rel` contains both `noopener` and `noreferrer`. For any configured Bizum URL that is not an https URL, `assertConfigUrls` throws a `ConfigError` naming the `donations.bizum.url` field.

**Validates: Requirements 14.6, 14.7, 14.8, 14.10, 14.11, 14.12, 20.2, 20.4, 20.5**

### Property 42: IBAN validation accepts only valid IBANs and placeholders

For any string, `isValidIban` returns true if and only if, after removing spaces and converting to upper case, the value has the generic IBAN structure, the mod-97 checksum equals 1 and, for country code `ES`, the value is exactly "ES" followed by 22 digits. Generated valid IBANs (built by computing the check digits for random country and account parts, including `ES` ones with random spaces and lower-case letters) are accepted; any valid IBAN with one changed digit (breaking the checksum), a Spanish IBAN with a wrong length or non-digit characters, and arbitrary strings are rejected. `assertBankConfig` accepts any value that contains the text "placeholder" (any case) without checking the checksum, accepts any valid IBAN, and for every other value throws a `ConfigError` whose message contains the field name `donations.bank.iban`.

**Validates: Requirements 14.21, 14.22**

### Property 43: Help blocks render in configuration order with escaped values and safe links [security]

For any non-empty list of Help_Blocks of the known types (`acoge`, `donate` with any ordered `subBlocks` of `bizum`, `bank` and `material`, `merch`, `links`) with arbitrary titles, texts, labels, Material_Items and https URLs (including `<`, `>`, `"`, `'`, `&` and non-ASCII characters), the rendered How_To_Help page contains the blocks in exactly the order of the list and the sub-blocks of each Dona block in exactly the order of its `subBlocks`, each title, text and Material_Items entry appears HTML-escaped and creates no element or attribute, the Material_Items appear as list items in configuration order, every external block link or button is an anchor whose `href` equals the escaped configured URL with `target="_blank"` and a `rel` containing both `noopener` and `noreferrer`, and every Internal_Page_Link is an anchor whose `href` is the configured page file name with no `target` attribute. The Acoge block contains a mailto link to the Contact_Email only with subject "Quiero ser casa de acogida". The merch block renders exactly the three buttons "Calendario", "Tote bag" and "Sudadera". The bank sub-block shows the IBAN, beneficiary and concept as escaped text and a copy button for the IBAN. For any external Help_Block link whose URL is not https, `assertConfigUrls` throws a `ConfigError` naming the offending field (for example `helpBlocks[3].links[2].url`), and for any `page` value outside the fixed page list (including `../x.html`, `https://...` and `adopta.html?x`) `isInternalPageLink` rejects it and the loader throws naming the field.

**Validates: Requirements 14.2, 14.13, 14.14, 14.15, 14.16, 14.17, 14.18, 14.23, 14.24, 14.25, 14.26, 14.27, 14.28, 14.29, 14.30, 20.4, 20.5, 20.19**

### Property 44: Period folder selection keeps exactly the folders of the requested period

For any valid Period and any listing of Pictures_Folder folder names (random mixes of `YYYYMM_<name>` folders of the requested period, folders of other periods and names that do not match `YYYYMM_<name>`, including names with accents and further underscores), `selectPeriodFolders` returns as Dog_Folders exactly the folders whose name matches the pattern and starts with the Period followed by an underscore, with the Dog_Name_Part equal to the text after the first underscore; produces no warning for matching folders of other periods; and produces exactly one `invalid-folder-name` warning, naming the folder, for each folder that does not match the pattern.

**Validates: Requirements 4.1, 4.17, 4.18**

### Property 45: Arrival year is accepted only as a 4-digit year from 1990 to the Build_Year

For any string and any Build_Year from 1990 onward, `parseArrivalYear(raw, buildYear)` returns valid with `year = Number(raw.trim())` if and only if `raw.trim()` matches `^\d{4}$` and 1990 <= year <= buildYear. In particular 1989, buildYear + 1, two-digit years, dates such as `03/2021` or `2021-03-01`, decimals such as `2021.0`, signs, internal spaces and the empty string are rejected, and 1990 and buildYear themselves are accepted.

**Validates: Requirements 3.4, 3.12**

### Property 46: Volunteer captions derive from the file name and never leak into paths

For any Drive file name (including names with several dots, multiple or trailing underscores, spaces, accents and markup characters such as `<`, `"` and `&`), `volunteerCaption(fileName)` returns the empty string when the name starts with `_`, and otherwise returns the name without its last extension, with every `_` replaced by a space, repeated whitespace collapsed and surrounding whitespace removed; the result never contains `_`. Rendering a Volunteer_Photo shows a `<figcaption>` whose text equals the HTML-escaped caption if and only if the caption is not empty, and the `alt` attribute equals the escaped caption, or "Voluntario/a de Animals Sense Sostre" when the caption is empty. No markup in a file name creates an element or attribute, and Volunteer_Photos appear in the order of their normalized file names.

**Validates: Requirements 8.8, 8.11, 20.22, 24.4, 24.5, 24.6**

### Property 47: Carousel navigation cycles through every Hero_Photo and previous inverts next

For any number of Hero_Photos N >= 2 and any starting index, applying `next` N times returns to the starting index after visiting every index exactly once, `previous(next(state))` and `next(previous(state))` both equal the original index, `next` on the last index gives 0 and `previous` on index 0 gives N - 1. For N = 1 the rendered Front_Page contains one static image and no carousel controls; for N = 0 it contains the placeholder hero image and no carousel controls.

**Validates: Requirements 23.4, 23.5, 23.6, 23.12**

### Property 48: Carousel autoplay runs only when motion is allowed and nothing pauses it

For any carousel state (any count, `reducedMotion`, `paused`, `hovered` and `focused` flags), `shouldAutoplay` returns true if and only if count > 1, `reducedMotion` is false, `paused` is false, `hovered` is false and `focused` is false. In particular, for every state with `reducedMotion` true the result is false, so with reduced motion the displayed Hero_Photo changes only through `next` and `previous`. `togglePause` applied twice returns the original `paused` value.

**Validates: Requirements 23.8, 23.9, 23.10, 23.11**

### Property 49: FAQ entries render in order as collapsed details with escaped text and safe links [security]

For any non-empty ordered list of FAQ_Entries with arbitrary questions, answers and link labels (including `<`, `>`, `"`, `'`, `&`, newlines and non-ASCII characters) and https link URLs, `faq.html` contains exactly one `<details>` element per entry, in list order, none with the `open` attribute; each `<details>` has exactly one `<summary>` whose text equals the HTML-escaped question, and its content contains the HTML-escaped answer; no text creates an element or attribute; and every answer link is an anchor whose `href` equals the escaped URL with `target="_blank"` and a `rel` containing `noopener` and `noreferrer`. For any FAQ link whose URL is not https, `assertConfigUrls` throws a `ConfigError` naming `faq[i].links[j].url`, and for any entry with an empty question or answer the loader throws naming that entry.

**Validates: Requirements 20.22, 20.23, 25.1, 25.2, 25.3, 25.4, 25.6, 25.7**

### Property 50: Missing text keys always fail the build naming every key and its page

For any Content_Config obtained by removing any non-empty subset of the keys listed in `PAGE_TEXT_KEYS` from a complete Content_Config, `assertContentKeys` throws a `ConfigError` whose message contains every removed key together with the page that requires it, and no key that is still present. For any complete Content_Config it does not throw, and every page renders without a missing-key error.

**Validates: Requirements 26.4**

### Property 51: Draft count equals the number of "borrador" entries and invalid statuses fail

For any Content_Config tree whose Content_Entries carry statuses chosen from "borrador" and "revisado", `countDrafts` returns exactly the number of entries with status "borrador" (including entries inside lists such as FAQ_Entries, volunteer requirements and Material_Items), the generator records one `draft-content` warning with that count if and only if the count is greater than 0, and the build does not fail because of drafts. For any Content_Config in which at least one entry has a missing status or a status outside the two allowed values, `assertContentStatuses` throws a `ConfigError` naming the text key of each such entry.

**Validates: Requirements 11.3, 26.2, 26.3**

## Testing Strategy

**Unit tests** cover specific examples and structural or integration concerns that are not meaningfully randomizable:

- Workflow YAML: `workflow_dispatch` with the required input (Req 1.1), secrets read from `secrets.*` (Req 2.1), `deploy` needs `build` (Req 1.5, 1.6), **[security]** least-privilege permissions per job, input passed through an env var and not interpolated in `run`, every `uses:` pinned to a 40-character SHA, `npm ci` used (Req 20.6 to 20.9).
- **[security]** Repository scan: no file in the repository matches credential patterns (for example `private_key`, `BEGIN PRIVATE KEY`), `package.json` dependencies use exact versions and a lock file exists (Req 20.1, 20.6); Google clients request only read-only scopes (Req 20.10).
- Config schema: required fields present, at most 5 adoption steps, at least one To and one BCC adoption address, TikTok URL present and https, `helpBlocks` non-empty with known types, merch block with its three buttons, bank fields present, the real Adoption_Form_URL value (Req 7.5, 8.2, 12.2, 13.2, 14.2, 14.16, 14.20, 18.5).
- Sheet-read failure causes non-zero exit with a descriptive message (Req 3.5); a sheet with invalid arrival years (for example "2030", "1989", "03/2021") or invalid Sexo causes non-zero exit before any Drive call (Req 3.4, 3.9, 3.12); a sheet missing the header "Sexo", "Raza" or "Año de llegada" fails naming the missing headers, including the current demo sheet header row Nombre, Edad, Tamaño, Descripción (Req 3.7); a sheet that still has "Fecha de llegada" instead of "Año de llegada" fails naming "Año de llegada"; the demo row (Roïbos, 8, grande, "osito amoroso con ojitos de caramelo") parses once the three new columns are added, with age 8, its breed and its arrival year (Req 3.10, 3.13).
- Config schema additions: five navigation labels with defaults "Nuestra manada", "Nuestros besties", "Adóptame", "Ayúdanos", "FAQ" and the string "Ellos te esperan" appearing nowhere in the generated site (Req 12.2); `forms.volunteer` equals `https://forms.gle/1dnnH9YYvGz8Ch7y8` and `amazonWishlist.url` equals the real wish list URL (Req 7.6, 14.31); default `helpBlocks` order Acoge, Adopta, Dona (Bizum, transferencia, Material), Merch, Amazon wish list, Ven a ayudar (Req 14.32).
- Content_Config: the default `config/content.json` loads, every text key in `PAGE_TEXT_KEYS` resolves, every entry has status `borrador` or `revisado`, the initial FAQ has the four required entries in order, and the draft length guidelines hold (headline at most 90 characters, FAQ answers at most 900, other paragraphs at most 400) (Req 25.5, 26.1, 26.7). A build with drafts succeeds and the summary shows the count (Req 11.3).
- Front_Page (`index.html`): with 3 Hero_Photos the carousel has "Anterior", "Pausar" and "Siguiente" native buttons and one visible slide; with 1 photo a static image and no controls; with 0 photos the placeholder hero image, no controls and a `hero-empty` warning; headline from `home.headline`; call to action links to `perros.html`; every hero image has the configured `alt` (Req 23.1, 23.4 to 23.7, 23.13, 23.14).
- Who_We_Are page (`manada.html`): block order volunteer grid, "Qué hacemos", "¿Te unes?" (requirements list in config order), "¿Sigues interesado?" (button to the volunteering form, new tab, `rel="noopener noreferrer"`), then the "Conoce nuestro día a día" Instagram and TikTok buttons; `Ana_y_Luis.jpg` shows "Ana y Luis", `_grupo.jpg` shows no caption and the generic `alt`; an empty Volunteers_Folder renders the page without the grid and a `volunteers-empty` warning (Req 8.1, 8.4, 8.8 to 8.12, 24.4, 24.5).
- FAQ_Page (`faq.html`): rendering test with the default content (four `<details>` in order, all closed, `<summary>` with the question text) and with a hostile entry; an empty question fails naming the entry; a non-https link fails naming `faq[i].links[j].url` (Req 25).
- Site photo pipeline with a mocked Drive client: Hero_Folder and Volunteers_Folder listings mixing jpg/png/webp, an mp4 (skipped, `images-only`), a `.heic` and a `.mov` (hints), a nested folder and a corrupt jpg; only valid images are published as `hero-{n}-{w}.jpg` / `voluntario-{n}-{w}.jpg`, no Drive name appears in any output path, and no download is recorded for skipped entries (Req 19.6, 20.21, 23.2, 23.3, 24.2, 24.3).
- Navigation: on a 375px viewport simulation the Menu_Button toggles the nav and `aria-expanded`, Escape closes it; from 768px the nav is visible and the button hidden (CSS check); the Brand_Link goes to `index.html` from top-level and `dogs/` pages (Req 12.6 to 12.9).
- Mail links: the Dog_Page "Cuéntame más" link is `mailto:ppp.sensesostre%40gmail.com?subject=...` with no `bcc`; the Adoption page link keeps To `adopciones.ass@gmail.com` and BCC `ppp.sensesostre@gmail.com`; the Acoge link has subject "Quiero ser casa de acogida" and no `bcc` (Req 13.7, 14.27, 16.1, 16.8).
- Period selection: the folder `202612_roïbos` matches the Sheet row "Roïbos" for period 202612; building 202611 with only 202612 folders fails with an error naming 202611 (Req 1.4); folders of other periods give no warning, a folder named `fotos_202612` or `roibos` gives an `invalid-folder-name` warning (Req 4.17, 4.18).
- Adoption page: iframe `src` is the adoption URL with `embedded=true`, `sandbox` and `referrerpolicy` present, CSP `frame-src` contains `https://docs.google.com` only on this page, the visible "Quiero adoptar" link opens in a new tab with `rel="noopener noreferrer"`, and the contact mailto has To `adopciones.ass@gmail.com` and BCC `ppp.sensesostre@gmail.com` (Req 13.5 to 13.7, 20.11, 20.18). A non-Google adoption URL renders only the link and no iframe.
- Global social buttons: header icons with `aria-label` and footer labelled "Instagram" and "TikTok" buttons on every page; Who_We_Are shows "Conoce nuestro día a día" (Req 8.5 to 8.7, 18.6 to 18.8).
- Help blocks: [security] external Help_Block links, merch buttons, wish list and volunteering "Ven al refugio" link carry `target="_blank"` and `rel="noopener noreferrer"`, the Adopta Internal_Page_Link `adopta.html` has no `target`, values are escaped, a non-https link URL is rejected naming the field, an invalid `page` value is rejected naming the field, the Material list renders in order, the IBAN copy button and selectable IBAN text exist, a placeholder IBAN passes and an invalid non-placeholder IBAN fails naming `donations.bank.iban` (Req 14.13 to 14.32, 20.19).
- Navigation label: the fourth label defaults to "Ayúdanos" and the strings "Échanos una pata" and "Ellos te esperan" appear nowhere in the generated site (Req 12.2).
- Video pipeline with a mocked Drive client: 60 MiB file included with warning, 120 MiB file excluded with warning, `.mov` skipped without download with a `skipped-file` warning with reason `mov-unsupported` that mentions MP4 and "Más compatible" (Req 4.15, 17.3 to 17.5); site over 900 MiB produces `site-size` warning (Req 17.6).
- Photo pipeline with a mocked Drive client and synthetic `sharp` buffers: a folder mixing valid jpg/png/webp, a `.pdf`, a `.svg`, a `.heic` (warning mentions JPEG and "Más compatible"), a `.mov` (warning mentions MP4 and "Más compatible"), a `.jpg` with mimeType `application/pdf`, a corrupt `.jpg` and a text file renamed `.png`, a nested subfolder; only the valid images are published, the others produce one warning each naming the dog folder and file name, and the mock records no download for files skipped by metadata (Req 4.8 to 4.13, 20.17). A loose file in the Pictures_Folder is ignored with a `loose-file` warning (Req 4.12).
- Donation block: How_To_Help page shows the Spanish call to donate, the Bizum_Identifier and Bizum_Concept as text and the "Copiar" button (Req 14.5, 14.8); with a configured URL the link has `target="_blank"` and `rel="noopener noreferrer"`, without a URL no link is rendered (Req 14.10, 14.11); the copy button writes the identifier to the clipboard (Req 14.9); a non-https or missing-field Bizum config is rejected (Req 14.12).
- Static structure: Filter_Panel contains three filter types (Req 6.1), "no dogs found" message (Req 6.7), Adoption page has at most 5 steps and the "Quiero adoptar" button (Req 13), Who_We_Are page shows the volunteering form link (Req 8.4), How_To_Help shows foster and volunteer links (Req 14.4), Instagram embed failure leaves the page intact (Req 9.7, 17.9), Instagram iframe has `sandbox` and `referrerpolicy="no-referrer"` (Req 20.14).
- Keyboard operability of Navigation_Bar, Filter_Panel, gallery and buttons through simulated key sequences (Req 10.5).
- Single-photo Dog_Page renders a static image with no gallery controls or viewer, and the client script attaches no gallery behavior to it (Req 15.7).
- Styles test (automated, reads `src/client/styles.css` and the placeholder SVGs): no `filter`, `backdrop-filter` or `mix-blend-mode` declaration applies to dog images or videos, and no `grayscale`, `sepia` or `saturate` function appears (Req 10.7); every colour value is black, white or a neutral grey (Req 10.6, 21.6); every text/background pair declared for the palette reaches a contrast ratio of at least 4.5:1 (Req 10.8).
- Manual checks: Spanish copy review of the `borrador` texts (Req 10.1, 26.7: short, direct, touching, dogs as protagonists), responsive layout from 320px to 1920px including the nav at the top right from 768px (Req 10.3, 12.6), visual conformity with the chosen Style_Option (Req 21.5) and with the Style_Direction (Req 21.6, 21.7), confirmation of the navigation labels and email routing of the Google Form (outside the site), the volunteer liability review and the FAQ legal review (outside the code).

**Property tests** (minimum 100 iterations each, using `fast-check`) implement Properties 1 to 51 except the removed Property 13, tagged with:

**Feature: ppp-sense-sostre-website, Property {number}: {property title}**

Pure modules (`validatePeriod`, `parseDogFolderName`, `selectPeriodFolders`, `isValidIban`, `assertBankConfig`, `loadSecrets`, `redact`, `parseDogRows`, `parseArrivalYear`, `normalizeName`, `matchFoldersToDogs`, `assignSlugs`, `buildMailto`, `buildAdoptionContactLink`, `buildMoreInfoLink`, `buildFosterContactLink`, `parseGoogleFormUrl`, `moreInfoLabel`, `classifyMedia`, `selectImagesOnly`, `volunteerCaption`, `videoSizePolicy`, `parseInstagramPostUrl`, `isAllowedHttpsUrl`, `isInternalPageLink`, `planImageVariants`, `escapeHtml`, rendering functions, `computeTimeRange`, `buildFilterOptions`, `applyFilters`, `formatWarning`, `buildSummary`, `assertContentKeys`, `assertContentStatuses`, `countDrafts`, the carousel state functions `next`, `previous`, `togglePause`, `shouldAutoplay`) are tested directly. `resizeToMaxWidth` is tested with `sharp` against synthetic buffers. Drive and Sheets calls are mocked.

**Security-tagged tests are not optional.** Property tests for Properties 3, 4, 5, 25, 29, 30, 31, 32, 37, 39, 40, 41, 43 and 49, and the security unit tests above, are required tasks with the `[security]` tag in their title. Other test tasks keep their existing optional markers.
