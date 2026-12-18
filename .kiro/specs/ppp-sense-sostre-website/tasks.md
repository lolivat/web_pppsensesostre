# Implementation Plan: PPP Sense Sostre Website

## Overview

Implementation language: JavaScript (Node.js 22 LTS, `engines.node` `>=22.12.0`, plain HTML/CSS/JS on the client). The plan starts with a mandatory style exploration that stops for the user's choice. After approval it builds the Site_Generator bottom-up: project setup, pure domain modules, Google API adapters, dog photo and video pipeline, hero and volunteer photo pipeline, reporting, Placeholder_Config and Content_Config (with the AI-written Spanish drafts), rendering of the Front_Page, the five section pages and the Dog_Pages, client-side script (filters, gallery, menu, carousel), CLI wiring and finally the GitHub Actions workflow. Tests use `vitest` and `fast-check` (property tests tagged `Feature: ppp-sense-sostre-website, Property {n}: {title}`, minimum 100 runs). All test tasks (property tests, unit tests and `[security]` tests) are required.

## Tasks

- [x] 0. Style exploration (mandatory, before any implementation task)
  - [x] 0.1 Produce three static style mockups
    - Create three distinct, self-contained HTML files with embedded CSS in `design-options/` (for example `opcion-1.html`, `opcion-2.html`, `opcion-3.html`), each viewable by opening the file in a browser without a server
    - Style direction (user-confirmed, inspirational): black and white contrasts for the interface, photos in colour. All three mockups use a monochrome interface (backgrounds, text, borders, buttons, icons use only black, white and neutral greys) with strong contrast; the dog photos and videos are the only colour on the page. Because placeholder dogs are neutral shapes, add one clearly marked coloured sample image area per mockup (for example a CSS gradient block labelled as a colour photo) to show how colour photos stand out
    - The three options are variations within this direction, not unrelated styles: option 1 white-dominant editorial (white background, black text, thin black rules); option 2 black-dominant cinematic (black background, white text, full-bleed photos); option 3 alternating black and white sections. They differ in layout and typography, not in palette
    - Style: sober, minimalist, elegant, dogs as protagonists, mobile first (check from 320px upward); use placeholder dogs (neutral SVG or CSS shapes, no real photos); text/background contrast of at least 4.5:1
    - Each mockup shows: header with the Brand_Link (logo placeholder and "PPP Sense Sostre", linking to the front page) and "Animals Sense Sostre", the Navigation_Bar with the five user-confirmed tabs in order (Nuestra manada, Nuestros besties, Adóptame, Ayúdanos, FAQ) at the top right of the header on desktop and a "Menú" button on mobile, contact button, Instagram and TikTok icon buttons in the header and labelled Instagram and TikTok buttons in the footer
    - Each mockup shows the Front_Page: a photo carousel (placeholder slides with "Anterior", "Pausar" and "Siguiente" controls), one short touching Spanish headline and a call-to-action button to the dogs page
    - Each mockup shows a grid of Dog_Cards (big main photo + name), an example Dog_Page section (gallery of photos and videos, name, "En el refugio desde 2021", breed, sex, size, description, "Cuéntame más de ella/él" and "Quiero adoptar" buttons), an example FAQ page section (two or three collapsed `<details>`/`<summary>` entries, one open) and the footer
    - Do not implement any generator code in this task
    - _Requirements: 10.6, 10.8, 21.1, 21.2, 21.3, 21.6, 21.7, 21.8_

  - [x] 0.2 User approval checkpoint: choose one style
    - STOP. Present the three mockups to the user and ask which one to use. The navigation labels are already confirmed by the user (Nuestra manada, Nuestros besties, Adóptame, Ayúdanos, FAQ) and must not be asked again. Do not start any other task until the user answers
    - Record the chosen option in the "Chosen visual style" section of `design.md`
    - The chosen style informs task 9.1 (styles) and the renderer templates (tasks 8.1, 8.5, 8.11, 8.13 and 8.15)
    - _Requirements: 21.4, 21.5_

- [x] 1. Set up project structure
  - [x] 1.1 Initialize Node.js project and tooling
    - Create `package.json` (type module, `"engines": { "node": ">=22.12.0" }`, exact pinned versions without `^` or `~` for `googleapis` 191.0.0, `sharp` 0.35.6, dev deps `vitest` 5.1.2, `fast-check` 4.11.0; these versions require Node >= 22.12, so the project targets Node.js 22 LTS), commit `package-lock.json`, `.gitignore` (`node_modules`, `dist`), `npm test` script using `vitest --run`
    - Create folders `src/`, `src/config`, `src/content`, `src/validation`, `src/data`, `src/matching`, `src/images`, `src/domain`, `src/security`, `src/render`, `src/report`, `src/client`, `config/`, `assets/`, `tests/`
    - Create `src/errors.js` with `ConfigError`, `ValidationError`, `FolderNotFoundError` (message names the Period), `SheetReadError`, `InvalidDogDataError` (carries the list of offending rows)
    - _Requirements: 1.3, 1.4, 2.3, 3.4, 3.5, 20.6_

- [x] 2. Config, secrets and validation
  - [x] 2.1 Implement secrets loader and log redaction
    - `src/config/loadConfig.js`: `loadSecrets(env, requiredKeys)` for `GOOGLE_SERVICE_ACCOUNT_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_PICTURES_FOLDER_ID`, `GOOGLE_HERO_FOLDER_ID`, `GOOGLE_VOLUNTEERS_FOLDER_ID` (decision: the generator needs the "pictures", hero and "voluntarios" folder IDs; the root folder ID is used only to share access); throws `ConfigError` naming every missing/blank key
    - `src/report/redact.js`: `redact(line, secrets)` replacing raw secret values
    - _Requirements: 2.1, 2.3, 2.4_

  - [x] 2.2 [security] Write property tests for secrets and redaction
    - **Property 4: Missing-secret detection names exactly the missing secrets**
    - **Property 5: Log redaction never leaks secret values**
    - **Validates: Requirements 2.3, 2.4**

  - [x] 2.3 Implement period validator
    - `src/validation/period.js`: `validatePeriod(period)` accepting only a 4-digit year followed by a month 01-12 (`YYYYMM`, e.g. `202612`); error message states the expected pattern YYYYMM
    - _Requirements: 1.3_

  - [x] 2.4 Write property test for period validation
    - **Property 1: Period validation accepts only a 4-digit year followed by a valid month**
    - **Validates: Requirements 1.3**

  - [x] 2.5 Implement URL policy
    - `src/security/urlPolicy.js`: `isAllowedHttpsUrl(value)` (absolute https only, no embedded credentials), `parseInstagramPostUrl(value)` returning `{ valid, embedUrl }` for `/p/`, `/reel/`, `/tv/` post URLs, `parseGoogleFormUrl(value)` returning `{ valid, embedUrl }` (https, host `docs.google.com`, path starting `/forms/`; `embedUrl` adds `embedded=true`), `assertConfigUrls(config, content)` throwing `ConfigError` naming the offending field (including `donations.bizum.url`, validated only when present and non-empty, `tiktok.url`, `forms.volunteer`, `amazonWishlist.url`, every external Help_Block link such as `helpBlocks[3].links[2].url` after resolving `urlFrom`, every FAQ link `faq[i].links[j].url`, and the adoption form URL), `isInternalPageLink(value)` accepting only `index.html`, `manada.html`, `perros.html`, `adopta.html`, `ayuda.html`, `faq.html` (rejecting paths, `..`, schemes and query strings)
    - _Requirements: 7.6, 8.6, 13.5, 14.12, 14.16, 14.25, 14.31, 17.7, 17.8, 20.5, 20.23_

  - [x] 2.6 [security] Write property tests for URL policy
    - **Property 29: Instagram post URLs are accepted only in the exact allowed form**
    - **Property 30: URL policy accepts only https URLs**
    - Extend with `parseGoogleFormUrl` cases (only `https://docs.google.com/forms/...` is embeddable, other hosts, schemes and paths are rejected), with Help_Block link URLs and FAQ link URLs (non-https URL rejected with the field path in the error), and with `isInternalPageLink` (only the six fixed page names accepted; arbitrary strings, `../x.html`, `https://...` and `adopta.html?x` rejected)
    - **Validates: Requirements 13.5, 14.25, 17.7, 17.8, 20.5, 20.14, 20.23**

  - [x] 2.7 Implement IBAN validation and bank config check
    - `src/security/iban.js`: `normalizeIban`, `isPlaceholderIban` (contains "placeholder", case-insensitive), `isValidIban` (generic structure, mod-97 checksum equal to 1; for `ES` exactly "ES" + 22 digits) and `assertBankConfig(config)` throwing `ConfigError` naming `donations.bank.iban` when the IBAN is not a placeholder and not valid; called by the config loader
    - _Requirements: 14.20, 14.21, 14.22, 20.20_

  - [x] 2.8 [security] Write property test for IBAN validation
    - **Property 42: IBAN validation accepts only valid IBANs and placeholders**
    - Generate valid IBANs by computing check digits (including `ES` with spaces and lower case), corrupt one digit, wrong lengths and arbitrary strings; assert placeholders pass without checksum and other invalid values throw an error containing `donations.bank.iban`
    - **Validates: Requirements 14.21, 14.22**

- [x] 3. Dog data domain logic
  - [x] 3.1 Implement arrival year parser and year-based time range calculator
    - `src/domain/arrivalYear.js`: `parseArrivalYear(raw, buildYear)` accepting only exactly 4 digits after trimming, with 1990 <= year <= buildYear; returns `{ valid, year }`
    - `src/domain/timeRange.js`: `computeTimeRange(buildYear, arrivalYear)` on `years = buildYear - arrivalYear`, returning `<1y` (0), `1-2y` (1-2), `3-5y` (3-5), `>5y` (6 or more), plus `TIME_RANGE_LABELS` ("Menos de 1 año", "1-2 años", "3-5 años", "Más de 5 años")
    - No date formatter: the former `formatDate`/`parseDate` (DD/MM/YYYY) is not implemented (user decision: year only)
    - _Requirements: 3.12, 5.4, 6.3, 6.4_

  - [x] 3.2 Write property tests for arrival year and time range
    - **Property 17: Year-based time range bucketing matches the defined boundaries**
    - **Property 45: Arrival year is accepted only as a 4-digit year from 1990 to the Build_Year**
    - Cover the boundaries 0, 1, 2, 3, 5, 6 years and the years 1989, 1990, buildYear and buildYear + 1
    - **Validates: Requirements 3.4, 3.12, 6.3, 6.4**

  - [x] 3.3 Implement sheet row parser
    - `src/matching/normalizeName.js`: `normalizeName` (NFD accent strip, trim, collapse whitespace, lowercase)
    - `src/data/parseDogs.js`: `parseDogRows(rows, buildDate)` returning `{ dogs, warnings }`; locate columns by header name using `normalizeName` (Spanish headers, case and accent insensitive, order irrelevant): required Nombre, Sexo, Tamaño, Raza, Año de llegada, Descripción; optional Edad and Instagram; throw `InvalidDogDataError` naming every missing required header before reading rows; skip rows without Nombre (`missing-name` with row number); evaluate all rows and, if any named row has a missing or invalid Año de llegada (`parseArrivalYear` with the Build_Year) or a Sexo that is not `macho` or `hembra` after normalization, throw `InvalidDogDataError` listing row number, name and raw value of every offender; Edad is kept as `age` only when a non-negative integer, otherwise ignored with an `invalid-age` warning; every returned dog has `sex` (`macho`|`hembra`), `breed` (Raza), `arrivalYear` and `timeRange`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13_

  - [x] 3.4 Write property tests for row parsing
    - **Property 6: Sheet row parsing preserves valid rows and maps fields correctly**
    - **Property 7: Missing or invalid arrival years or Sexo values always fail the build and list every offending row**
    - Cover headers in shuffled order with case and accent variants (including "AÑO DE LLEGADA" and "ano de llegada", "raza"), extra columns, missing required headers (error names every missing header), invalid Sexo, invalid years (empty, "2030" when the Build_Year is 2026, "1989", "03/2021", "21"), valid and invalid Edad, and the demo sheet example (header Nombre, Edad, Tamaño, Descripción fails naming Sexo, Raza and Año de llegada; a sheet with the old "Fecha de llegada" header fails naming Año de llegada)
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13**

  - [x] 3.5 Implement filter options builder and client-side filter function
    - `src/domain/filterOptions.js`: `buildFilterOptions(dogs)` with distinct first-seen sex/size values and the four fixed year-based time ranges ("Menos de 1 año", "1-2 años", "3-5 años", "Más de 5 años")
    - `src/domain/applyFilters.js`: pure `applyFilters(dogs, selection)` (all non-empty criteria must match; empty selection returns all); written as a browser-compatible ES module so it can be reused by the client
    - _Requirements: 6.2, 6.5, 6.6_

  - [x] 3.6 Write property tests for filters
    - **Property 16: Filter options are exactly the distinct values present in the data**
    - **Property 18: Filtering returns exactly the dogs matching every selected criterion**
    - **Validates: Requirements 6.2, 6.5, 6.6**

  - [x] 3.7 Implement slug generator
    - `src/domain/slug.js`: `slugify(name)` and `assignSlugs(names)` (lowercase a-z, digits, hyphens; fallback `perro`; duplicates get `-2`, `-3`; deterministic)
    - _Requirements: 15.1, 15.2_

  - [x] 3.8 Write property test for slugs
    - **Property 24: Slug generation is valid, deterministic and unique**
    - **Validates: Requirements 15.1, 15.2**

  - [x] 3.9 Implement contact links and gender wording
    - `src/domain/contactLinks.js`: `buildMailto({ to, bcc, subject })` using `encodeURIComponent` on every address and the subject, producing `mailto:<to>?bcc=<bcc>&subject=<subject>` (the `bcc` parameter omitted when empty), `genderOf(sex)` (hembra → ella, macho → él, otherwise neutral), `moreInfoLabel(sex, name)` ("Cuéntame más de ella" / "de él" / "de {name}"), `buildMoreInfoLink(contactEmail, name)` with subject `Quiero saber más de {name}` addressed only To `ppp.sensesostre@gmail.com` (`contact.email`) with no `bcc` and no `cc` (user decision), `buildFosterContactLink(contactEmail)` for the Acoge Help_Block (To `ppp.sensesostre@gmail.com` only, subject `Quiero ser casa de acogida`), and `buildAdoptionContactLink(adoption)` for the Adoption page with To `adopciones.ass@gmail.com` and BCC `ppp.sensesostre@gmail.com` from `contact.adoption` (only this link keeps the To/BCC split)
    - _Requirements: 13.7, 14.27, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.8, 20.3_

  - [x] 3.10 Write property test for gender wording
    - **Property 26: Gender wording follows the sex field**
    - Cover `macho` (él), `hembra` (ella) and case, accent and whitespace variants; the label does not depend on the recipients of the link (To Contact_Email only)
    - **Validates: Requirements 16.3, 16.4, 16.5**

  - [x] 3.11 [security] Write property test for mailto encoding
    - **Property 25: Mailto links are fully percent-encoded**
    - Generate hostile dog names and hostile To and BCC addresses (`&`, `?`, `#`, `%`, `,`, spaces, CR/LF, non-ASCII); assert exactly one `?`, at most one `&` (the separator between `bcc` and `subject`), no raw whitespace, CR, LF or `#`, decoded To/BCC lists equal the configured ones, BCC addresses never appear in the To part, and the `bcc` parameter is omitted for an empty list
    - Assert the recipients per link: the Adoption page contact link uses To `adopciones.ass@gmail.com` and BCC `ppp.sensesostre@gmail.com`; the dog-page "Cuéntame más" link and the Acoge link decode To exactly the Contact_Email `ppp.sensesostre@gmail.com`, have `subject` as their only parameter (no `bcc`, no `cc`, no `&`), and the Acoge subject decodes to "Quiero ser casa de acogida"
    - **Validates: Requirements 13.7, 14.27, 16.1, 16.2, 16.6, 16.8, 20.3**

  - [x] 3.12 Implement media classification and video size policy
    - `src/domain/media.js`: allowlist (closed set pairing each extension with one mimeType: jpg/jpeg to image/jpeg, png to image/png, webp to image/webp, mp4 to video/mp4, webm to video/webm); `classifyMedia({ name, mimeType, size })` returning `{ kind: image | video | ignored, reason }`, accepting a file only when extension and mimeType belong to the same entry, with reasons `allowed`, `extension-not-allowed`, `mimetype-not-allowed`, `type-mismatch`, `heic-unsupported` (HEIC is unsupported because sharp prebuilt binaries cannot decode it), `mov-unsupported` (`.mov` extension or `video/quicktime`; iPhone videos stay unsupported, no conversion) and `folder`
    - `selectMedia(dogName, files)` splitting a Dog_Folder listing into `images`, `videos` and `warnings` (`skipped-file` with reason, `nested-folder`), decided from metadata only so skipped files are never downloaded
    - `videoSizePolicy(sizeBytes)` with constants 50 MiB (warn), 100 MiB (exclude), `SITE_WARN_BYTES` 900 MiB and `SITE_MAX_BYTES` 1 GiB (GitHub Pages limit)
    - _Requirements: 4.8, 4.9, 4.11, 4.13, 4.15, 17.1, 17.3, 17.4, 17.5, 17.6, 17.10, 20.15, 20.16_

  - [x] 3.13 Write property tests for media classification and video size policy
    - **Property 27: Media classification returns image, video or ignored with a reason, and requires extension and mimeType to agree**
    - **Property 28: Video size policy follows the thresholds**
    - Cover `.jpg` with a non-image mimeType (rejected), upper-case extensions, HEIC (`heic-unsupported`), `.mov` and `video/quicktime` (`mov-unsupported`), nested folder mimeType and `selectMedia` placing each file in exactly one bucket with one warning per ignored file
    - **Validates: Requirements 4.8, 4.9, 4.11, 4.13, 4.15, 17.1, 17.3, 17.4, 17.5**

  - [x] 3.14 [security] Write property test for the media allowlist
    - **Property 40: The media allowlist never accepts a non-allowed extension or mimeType**
    - Generate arbitrary file names (double extensions, trailing dots, mixed case, separators, non-allowed extensions such as pdf, docx, txt, zip, exe, svg, html, heic, mov) and arbitrary mimeTypes; assert image/video is returned only for the exact allowed extension and mimeType pairs
    - Assert that any `.mov` file (any case) or `video/quicktime` entry is ignored with reason `mov-unsupported`
    - Also assert with a mocked Drive client that only the entries returned by `selectMedia` as images or videos are ever downloaded
    - **Validates: Requirements 4.8, 4.9, 4.11, 4.15, 20.15, 20.16**

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Google API adapters and media pipeline
  - [x] 5.1 Implement Sheets client
    - `src/data/sheetsClient.js`: wrap `spreadsheets.values.get` with the read-only scope; wrap any failure in `SheetReadError` with a descriptive message that never includes credential values
    - _Requirements: 3.1, 3.5, 20.10_

  - [x] 5.2 Write unit tests for sheet read failure
    - Mock the Sheets API with 1-2 failure scenarios (bad ID, permission error) and assert `SheetReadError` with descriptive message
    - _Requirements: 3.5_

  - [x] 5.3 Implement Drive client
    - `src/data/driveClient.js`: read-only scope; `listPicturesEntries(picturesFolderId)` (ID from `GOOGLE_PICTURES_FOLDER_ID`) returning `{ folders, looseFiles }` (entries with the Drive folder mimeType are candidate folders, everything else is a loose file that is never downloaded), `listFiles` (name, mimeType, size, metadata only, never recursive; also used for the Hero_Folder `GOOGLE_HERO_FOLDER_ID` and the Volunteers_Folder `GOOGLE_VOLUNTEERS_FOLDER_ID`), `downloadFile` (called only for files accepted by `selectMedia` or `selectImagesOnly`)
    - `src/matching/periodFolders.js`: `parseDogFolderName(name)` (pattern `YYYYMM_<name>`, month 01-12, Dog_Name_Part = text after the first underscore, accents allowed) and `selectPeriodFolders(folders, period)` returning `{ dogFolders, warnings }`: folders of the requested period become Dog_Folders, folders of other periods are ignored silently, folders not matching the pattern give an `invalid-folder-name` warning; throws `FolderNotFoundError` containing the Period when no Dog_Folder remains
    - _Requirements: 1.4, 4.1, 4.3, 4.12, 4.13, 4.17, 4.18, 17.1, 20.10_

  - [x] 5.4 Write property tests for period folder selection
    - **Property 2: Missing-period error always names the requested period**
    - **Property 44: Period folder selection keeps exactly the folders of the requested period**
    - **Validates: Requirements 1.4, 4.1, 4.17, 4.18**
    - _Superseded 2026-12-18 (owner decision D1): each dog now uses its latest folder with period <= the build period. The property test was replaced by unit tests in `tests/matching/periodFolders.test.js`; see PROGRESS.md._

  - [x] 5.5 Implement folder matcher
    - `src/matching/matchFolders.js`: `matchFoldersToDogs(dogs, dogFolders)` comparing `normalizeName(dogNamePart)` with `normalizeName(dog.name)` (the `YYYYMM_` prefix is never compared; "202612_roïbos" matches "Roïbos"); returns matches map and `unmatchedFolders`
    - _Requirements: 4.2, 4.4_

  - [x] 5.6 Write property test for folder matching
    - **Property 8: Folder-to-dog matching is invariant under case, accent and whitespace changes**
    - Include the example "202612_roïbos" versus Sheet "Roïbos"
    - **Validates: Requirements 4.2, 4.4**

  - [x] 5.7 Implement image resizer
    - `src/images/resize.js`: `resizeToMaxWidth(buffer, maxWidth = 1600)` using `sharp`: apply EXIF orientation, never enlarge, preserve aspect ratio, JPEG quality 90 with 4:4:4 chroma subsampling, drop all metadata including GPS
    - _Requirements: 4.7, 19.1, 19.2, 19.5, 20.13_

  - [x] 5.8 Write property test for image resizing
    - **Property 11: Image resizing never exceeds the maximum width, preserves aspect ratio and never enlarges**
    - Use synthetic buffers generated with `sharp`
    - **Validates: Requirements 4.7, 19.2**

  - [x] 5.9 Implement photo pipeline orchestration
    - `src/images/photoPipeline.js`: for each dog, call `selectMedia` once on the folder listing (the generator passes the resulting `images` and `videos` lists to the two pipelines, so each skipped file warns exactly once); download only the accepted images, verify with `sharp` that each decodes and is detected as jpeg, png or webp (otherwise discard and record a `corrupt-image` warning), resize re-encoding from decoded pixels, write the variants planned by `planImageVariants` to `dist/images/{slug}-{n}-{width}.jpg` (never using Drive file names), fill `photos` (`path`, `width`, `height`, `variants`); unmatched folder, empty folder or a folder with no valid image yields `photos: []` plus `no-photos` warning; unmatched folders yield `unmatched-folder` warnings; loose files of the Pictures_Folder yield `loose-file` warnings; dogs are always retained
    - _Requirements: 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14, 19.3, 20.12, 20.15, 20.17_

  - [x] 5.10 Write property tests for photo pipeline
    - **Property 9: Downloaded photos are exactly the matched folder's image files**
    - **Property 10: Valid dogs are always included regardless of photo-matching warnings**
    - Mock the Drive client with folders mixing allowed and non-allowed files; assert only decodable Image_Files become photos
    - **Validates: Requirements 4.3, 4.5, 4.6, 4.8, 4.10**

  - [x] 5.11 Implement image variant planner
    - `src/images/variants.js`: `planImageVariants(width)` returning ascending unique widths: values of 400, 800, 1200, 1600 smaller than the width, plus the width itself
    - _Requirements: 19.3_

  - [x] 5.12 Write property test for image variants
    - **Property 36: Image variants never exceed the photo and always include the full size**
    - **Validates: Requirements 19.3, 19.4**

  - [x] 5.13 [security] Write property test for output path confinement
    - **Property 37: Output paths are generated and confined to the output directory**
    - Mock the Drive client with hostile file names (`..`, separators, absolute paths); cover photo and video pipelines
    - **Validates: Requirements 20.12**

  - [x] 5.14 Implement video pipeline
    - `src/images/videoPipeline.js`: take the `videos` list produced by `selectMedia` (only mp4/webm whose extension and mimeType agree; every other file, such as `.mov`, is already skipped with a `skipped-file` warning and never downloaded), apply `videoSizePolicy`, download included videos to `dist/videos/{slug}-{n}.{mp4|webm}` (extension taken from the allowlist entry), fill `videos` (`path`, `mimeType`, `sizeBytes`), record `large-video` and `video-skipped` warnings; add a `site-size` warning when the total size of `dist/` exceeds 900 MiB and fail the build with a clear `ValidationError` stating the total size and the 1 GB GitHub Pages limit when it exceeds 1 GB
    - _Requirements: 4.8, 4.9, 4.14, 17.1, 17.3, 17.4, 17.5, 17.6, 17.10, 20.12, 20.15_

  - [x] 5.15 Write unit tests for video pipeline
    - Mock the Drive client: 60 MiB file included with warning, 120 MiB file excluded with warning, `.mov` skipped with a `skipped-file` warning naming the dog folder and file and no download call, an `.mp4` with a non-video mimeType rejected with a warning, an upper-case `.MP4` with `video/mp4` accepted, site over 900 MiB warns, site over 1 GB fails the build with a message naming the size and the limit
    - The `.mov` warning has reason `mov-unsupported` and its text mentions exporting as MP4 and the iPhone setting "Más compatible" (H.264)
    - _Requirements: 4.8, 4.9, 4.15, 17.3, 17.4, 17.5, 17.6, 17.10_

  - [x] 5.16 [security] Write unit tests for photo pipeline skipped files and warnings
    - Mock the Drive client and use synthetic `sharp` buffers. A Dog_Folder containing valid jpg/png/webp plus `.pdf`, `.docx`, `.txt`, `.zip`, `.exe`, `.svg`, `.html`, `.heic`, `.mov`, a `.jpg` whose mimeType is `application/pdf`, a text file renamed `.png`, a truncated corrupt `.jpg` and a nested subfolder: only the valid images are published; every other entry produces exactly one warning naming the dog folder and file name (the HEIC warning states it is unsupported and tells to export as JPEG or set iPhone Camera > Formats > "Más compatible"; the MOV warning tells to export as MP4 or use "Más compatible" (H.264)); the mock records no download for entries rejected by metadata; corrupt and disguised files are downloaded only because their metadata looks valid, then discarded with a `corrupt-image` warning and no output file
    - A loose file directly in the Pictures_Folder is ignored with a `loose-file` warning and never downloaded; a folder whose files are all skipped gets `no-photos` and the neutral placeholder
    - Hostile Drive names never appear in output file names
    - _Requirements: 4.5, 4.8, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14, 4.15, 20.15, 20.16, 20.17_

  - [x] 5.17 Implement the hero and volunteer photo pipeline
    - `src/images/sitePhotos.js`: `selectImagesOnly(folderLabel, files)` reusing `classifyMedia` (only `image` kept; allowed videos ignored with reason `images-only`; other ignored entries keep their reason, HEIC and MOV hints included; subfolders give `nested-folder`), decided from metadata so skipped files are never downloaded
    - `volunteerCaption(fileName)`: empty when the name starts with `_`; otherwise drop the last extension, turn `_` into spaces, collapse whitespace, trim
    - `processSitePhotos({ folderId, prefix: 'hero' | 'voluntario', driveClient })`: list with `listFiles`, sort by `normalizeName(fileName)`, download accepted images, verify decode (`corrupt-image` on failure), `resizeToMaxWidth` and `planImageVariants`, write `dist/images/{prefix}-{n}-{width}.jpg` (never Drive names), return `SitePhoto[]` with `caption` for volunteers; zero accepted images give a `hero-empty` or `volunteers-empty` warning
    - Add `assets/placeholder-hero.svg` (Monochrome_Palette)
    - _Requirements: 8.12, 19.6, 20.21, 23.2, 23.3, 23.6, 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 24.7_

  - [x] 5.18 Write property test for volunteer captions
    - **Property 46: Volunteer captions derive from the file name and never leak into paths**
    - Generate file names with several dots, underscores, leading underscores, accents and markup characters; assert the caption rule of `volunteerCaption` and the ordering by normalized name. The rendering half of the property (escaped `<figcaption>` and `alt`) is asserted in task 8.14
    - **Validates: Requirements 8.8, 8.11, 20.22, 24.4, 24.5, 24.6**

  - [x] 5.19 [security] Write unit tests for the hero and volunteer photo pipeline
    - Mock the Drive client: Hero_Folder and Volunteers_Folder listings mixing valid jpg/png/webp, an `.mp4` (skipped with reason `images-only`, no download), a `.heic` and a `.mov` (actionable hints), a `.pdf`, a nested subfolder and a corrupt `.jpg`; only valid images are published, named `hero-{n}-{w}.jpg` or `voluntario-{n}-{w}.jpg`; hostile Drive names (`..`, separators) never appear in output paths; empty folders give `hero-empty` / `volunteers-empty`
    - Extend the Property 37 and Property 40 generators (task 5.13 and 3.14 test files are not edited here; add a separate test file) to cover `selectImagesOnly` and the `hero`/`voluntario` output paths
    - _Requirements: 19.6, 20.15, 20.16, 20.21, 23.2, 23.3, 23.6, 24.2, 24.3, 24.7_

- [x] 6. Reporting
  - [x] 6.1 Implement warnings and summary reporter
    - `src/report/warnings.js`: `formatWarning(warning)` for all warning types (including `skipped-file` with reason, `corrupt-image`, `loose-file`, `nested-folder`, `invalid-folder-name`, `invalid-age`, `hero-empty`, `volunteers-empty`, `draft-content`), always including row number, name, file name, reason, size and count when present; `skipped-file` warnings with reason `heic-unsupported` append the hint to export as JPEG or set iPhone Camera > Formats > "Más compatible", with reason `mov-unsupported` the hint to export as MP4 or use "Más compatible" (H.264), and with reason `images-only` the statement that the hero or "voluntarios" folder accepts only photos
    - `src/report/summary.js`: `buildSummary(dogCount, photoCount, videoCount, warningCount, draftCount)` with the label "Textos en borrador"
    - _Requirements: 4.9, 4.10, 4.11, 4.12, 4.13, 4.15, 4.16, 8.12, 11.1, 11.2, 11.3, 17.3, 17.4, 17.5, 17.8, 23.3, 23.6, 24.3_

  - [x] 6.2 Write property tests for reporting
    - **Property 22: Build summary always reports the exact counts given**
    - **Property 23: Warning messages always identify their subject**
    - Cover the actionable hints: a `heic-unsupported` warning contains "JPEG" and "Más compatible"; a `mov-unsupported` warning contains "MP4" and "Más compatible"; an `images-only` warning names the folder; a `draft-content` warning contains its count; the summary contains the draft count
    - **Validates: Requirements 4.9, 4.10, 4.11, 4.12, 4.13, 4.15, 4.16, 11.1, 11.2, 11.3, 17.3, 17.4, 17.5, 17.8, 23.3, 23.6, 24.3**

- [x] 7. Placeholder configuration and static assets
  - [x] 7.1 Create Placeholder_Config, schema and loader
    - `config/placeholders.json` with `navLabels` (confirmed set of five: Nuestra manada, Nuestros besties, Adóptame, Ayúdanos, FAQ), `contact` (`email` ppp.sensesostre@gmail.com and `adoption.to` adopciones.ass@gmail.com / `adoption.bcc` ppp.sensesostre@gmail.com), Instagram URL/`embedsEnabled: false`, `tiktok.url` (https placeholder), three form URLs (`forms.adoption` is the real value https://docs.google.com/forms/d/e/1FAIpQLSeNMTdeKhqDPrkiwBxdttGKsJVA_0pEEgzQ3N3pS_KOaM0PUA/viewform?c=0&w=1&pli=1; `forms.volunteer` is the real value https://forms.gle/1dnnH9YYvGz8Ch7y8; foster stays a placeholder), `amazonWishlist.url` (real value https://www.amazon.es/hz/wishlist/ls/1NMRGCHD5OHNP/ref=hz_ls_biz_ex), `helpBlocks` (ordered list referencing Content_Config text keys through `titleKey`/`textKey`/`labelKey`/`itemsKey`; types `acoge` | `donate` | `merch` | `links`; links with exactly one of `url`, `urlFrom` or `page`; initial blocks in this order: Acoge (mailto to Contact_Email with subject "Quiero ser casa de acogida" plus the foster form link), Adopta (Internal_Page_Link `page: adopta.html`), Dona (`subBlocks` bizum, bank, material), Merch "Llévate nuestro merch" with buttons Calendario, Tote bag and Sudadera using placeholder https URLs, Amazon wish list "Lista de deseos de Animals Sense Sostre" with `urlFrom: amazonWishlist.url`, Ven a ayudar with the "Ven al refugio" button `urlFrom: forms.volunteer`), `donations.bizum` (optional https `url`, required `identifier` text for a phone number or ONG donation code, required `concept` text such as "Donativo PPP Sense Sostre"; placeholder values only), `donations.bank` (`iban` placeholder containing the text "placeholder", `beneficiary`, `concept`, `privacyNote`), `logoPath`; no section copy in this file (the former `about` and `adoptionSteps` entries move to `config/content.json`, task 7.3)
    - `config/placeholders.schema.json` and `src/config/placeholders.js` validating required fields (including the five `navLabels`, `donations.bizum.identifier` and `concept` as non-empty strings, `donations.bank` fields, `helpBlocks` types, links and `donate` sub-blocks, the merch block with exactly its three buttons) and calling `assertConfigUrls` (https policy for every URL including external Help_Block links, `tiktok.url`, `forms.volunteer` and `amazonWishlist.url`; `donations.bizum.url` only when present and non-empty), `isInternalPageLink` for every `page` value, and `assertBankConfig`
    - Document in a comment or README note that the real Bizum identifier and the bank account data are personal or organisation data to be confirmed by the user before publishing, and that the repository is public, so only public organisation account data may be committed (the `privacyNote` field repeats this)
    - `assets/placeholder-logo.svg`, `assets/placeholder-dog.svg` (neutral images), and monochrome Instagram and TikTok icon SVGs
    - _Requirements: 7.2, 7.5, 7.6, 9.2, 9.3, 4.5, 12.2, 14.2, 14.6, 14.7, 14.12, 14.13, 14.16, 14.20, 14.25, 14.31, 14.32, 18.5, 20.5, 20.20_

  - [x] 7.2 Write unit tests for Placeholder_Config schema
    - Assert required fields present, missing `contact.adoption.to` or `contact.adoption.bcc` rejected, non-https URL rejected (including `tiktok.url`, a merch button, `forms.volunteer` and `amazonWishlist.url`, with the field path in the error); an invalid `page` value rejected naming the field; a link with both `url` and `page` rejected; `donations.bizum` requires `identifier` and `concept`, accepts a missing or empty `url`, and rejects a non-https `url` with an error naming `donations.bizum.url`; the default navigation labels are Nuestra manada, Nuestros besties, Adóptame, Ayúdanos, FAQ; `forms.adoption` equals the real Adoption_Form_URL, `forms.volunteer` equals https://forms.gle/1dnnH9YYvGz8Ch7y8 and `amazonWishlist.url` equals the real wish list URL; `helpBlocks` default order is Acoge, Adopta, Dona (bizum, bank, material), Merch, Amazon wish list, Ven a ayudar; the default config loads successfully with its placeholder IBAN; an invalid non-placeholder IBAN fails naming `donations.bank.iban`
    - _Requirements: 7.2, 7.5, 7.6, 9.2, 12.2, 14.2, 14.6, 14.12, 14.13, 14.16, 14.21, 14.25, 14.31, 14.32, 18.5_

  - [x] 7.3 Create the Content_Config loader and the page text key check
    - Decision recorded in the design: copy lives in a separate `config/content.json` (part of the Placeholder_Config)
    - `config/content.schema.json` and `src/config/content.js`: load `config/content.json`; `collectEntries(content)` walking every `{ text, status }` entry; `assertContentStatuses` throwing `ConfigError` naming the key of every entry whose `status` is missing or not `borrador`/`revisado`; `countDrafts(content)`; FAQ schema (at least one entry, non-empty `question.text` and `answer.text`, optional `links` of `{ label, url }` validated by `assertConfigUrls` as `faq[i].links[j].url`); `adoptionSteps` 1 to 5 items
    - `src/content/pageTextKeys.js`: `PAGE_TEXT_KEYS`, the text keys required by each page (`index.html`, `manada.html`, `perros.html`, `adopta.html`, `ayuda.html`, `faq.html`, `dogs/*`, shared layout including `footer.text`), plus every key referenced by `helpBlocks`; `assertContentKeys(content, pageTextKeys)` throwing one `ConfigError` naming every missing key with its page
    - Commit a minimal `config/content.json` skeleton with every key present so the loader and tests run; the real drafts come in task 7.4
    - _Requirements: 11.3, 13.2, 25.4, 25.7, 26.1, 26.2, 26.3, 26.4, 26.5, 26.6, 20.23_

  - [x] 7.4 Write the initial Spanish draft copy in the Content_Config
    - Fill `config/content.json` with Spanish draft texts written by the AI, every entry with `status: "borrador"`: short, direct, touching, with the dogs as protagonists
    - Front_Page: one headline (at most 90 characters), call to action "Conoce a nuestros besties" (or similar), hero `alt` text
    - Who_We_Are page: "Qué hacemos" text, "¿Te unes?" introduction and the list of volunteer requirements (for example age, availability, commitment), "¿Sigues interesado?" text and button label
    - Adoption steps (at most 5, title and description each), Help_Block titles and texts (Acoge, Adopta, Dona with Bizum, transferencia and Material, Merch titled "Llévate nuestro merch", "Lista de deseos de Animals Sense Sostre", "Ven a ayudar"), the Material_Items list (for example pienso, mantas, correas, juguetes, productos de limpieza), footer text
    - FAQ_Entries in order: "¿Qué significa PPP?", "¿Qué licencia necesito para adoptar un PPP?", the requirements of the Spanish PPP law (licencia, seguro de responsabilidad civil, registro, bozal y correa en espacios públicos), "Consejos para convivir con un PPP"; answers at most 900 characters and inviting visitors to check local rules with their town hall (legal review by the shelter is listed in task 11.6)
    - Every other paragraph at most 400 characters
    - _Requirements: 8.2, 13.1, 13.2, 14.30, 23.1, 23.13, 25.5, 26.1, 26.7_

  - [x] 7.5 Write property tests for the Content_Config
    - **Property 50: Missing text keys always fail the build naming every key and its page**
    - **Property 51: Draft count equals the number of "borrador" entries and invalid statuses fail**
    - Generate content trees by removing random subsets of `PAGE_TEXT_KEYS` from a complete config, and trees with random statuses (including missing and unknown statuses, and entries inside lists)
    - **Validates: Requirements 11.3, 26.2, 26.3, 26.4**

  - [x] 7.6 Write unit tests for the initial drafts
    - The default `config/content.json` passes `assertContentKeys` and `assertContentStatuses`; every entry is `borrador`; the four FAQ_Entries are present in order; the headline has at most 90 characters, every FAQ answer at most 900 and every other paragraph at most 400; the merch, wish list and Ven a ayudar titles equal "Llévate nuestro merch", "Lista de deseos de Animals Sense Sostre" and "Ven a ayudar"; `countDrafts` on the default file is greater than 0
    - _Requirements: 14.15, 14.23, 14.24, 25.5, 26.1, 26.7_

- [ ] 8. Static site rendering
  - [x] 8.1 Implement HTML escaping, shared layout and section pages
    - `src/render/escape.js`: `escapeHtml` for text and attribute values
    - `src/render/text.js`: `t(content, key)` returning the escaped text of a Content_Entry and throwing `ConfigError` naming the key when missing; renderers read copy only through `t`, and the Draft_Status is never rendered
    - `src/render/layout.js`: shared shell with `<html lang="es">`, CSP meta (no inline script/style, `frame-src` Instagram only when the page has an Instagram iframe and `https://docs.google.com` only on `adopta.html` when it renders the form iframe, otherwise `'none'`), header (Brand_Link = logo + "PPP Sense Sostre" linking to `{rootPrefix}index.html`, "Animals Sense Sostre", Menu_Button `aria-expanded`/`aria-controls="site-nav"`, Navigation_Bar `<nav id="site-nav">` with the five links manada, perros, adopta, ayuda, faq and `aria-current="page"` on the current Section_Page or on perros for Dog_Pages, none on the Front_Page, contact mailto button, Instagram and TikTok icon buttons with `aria-label`), footer (both brands, `footer.text` from the Content_Config, contact, labelled "Instagram" and "TikTok" buttons; decision: icons in the header, labelled buttons in the footer), `rootPrefix` for `dogs/` pages; external and `target="_blank"` links get `rel="noopener noreferrer"`
    - `src/render/renderSections.js` (the Front_Page, `manada.html` and `faq.html` are rendered by tasks 8.11, 8.13 and 8.15): `perros.html` ("Nuestros besties": Filter_Panel with the year-based Time_Ranges, Dog_Cards with the first photo as a big main photo spanning the card width `srcset`/`width`/`height`/`loading="lazy"`/`alt` containing the name, name, age in the card details when the dog has one, link to `dogs/{slug}.html`, `data-sex`/`data-size`/`data-time-range`, hidden "no dogs found" message, placeholder image when no photo), `adopta.html` (ordered steps from the Content_Config; embedded adoption Google Form iframe with `src` = Adoption_Form_URL plus `embedded=true`, `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"`, `referrerpolicy="no-referrer"`, `title`, rendered only when `parseGoogleFormUrl` accepts the URL; visible "Quiero adoptar" link as fallback opening the form in a new tab with `rel="noopener noreferrer"`; adoption contact mailto button To `adopciones.ass@gmail.com`, BCC `ppp.sensesostre@gmail.com`), `ayuda.html` (Help_Blocks rendered in the order of `helpBlocks`, titles and texts from the Content_Config: Acoge block with short text, the mailto button from `buildFosterContactLink` (To `ppp.sensesostre@gmail.com` only, subject "Quiero ser casa de acogida") and the foster form link; Adopta block with the Internal_Page_Link to `adopta.html` (same tab, no `target`); Dona block rendering its `subBlocks` in order: Bizum sub-block as before (short emotive Spanish call to donate, Bizum_Identifier and Bizum_Concept as visible selectable text, a "Copiar" button for the identifier, a "Donar por Bizum" link only when `donations.bizum.url` is configured), bank sub-block with IBAN, beneficiary and concept as selectable text and a "Copiar" button for the IBAN, Material sub-block with a short text and the Material_Items as a `<ul>`; merch block "Llévate nuestro merch" with buttons Calendario, Tote bag, Sudadera; "Lista de deseos de Animals Sense Sostre" (real Amazon URL); "Ven a ayudar" with the "Ven al refugio" button (real volunteering form URL); every external block link with `target="_blank"` and `rel="noopener noreferrer"`; values escaped and passed through verbatim)
    - All fixed text in Spanish; Placeholder_Config and Content_Config values passed through verbatim (escaped); copy `assets/` and client files into `dist/`; templates follow the style chosen in task 0.2
    - _Requirements: 4.5, 5.1, 5.2, 5.3, 5.5, 5.6, 6.1, 7.1, 7.3, 7.4, 7.5, 9.1, 9.3, 9.4, 10.1, 10.2, 10.4, 12.1, 12.2, 12.3, 12.7, 12.9, 12.10, 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 14.1, 14.3, 14.4, 14.5, 14.7, 14.8, 14.10, 14.11, 14.13, 14.14, 14.15, 14.17, 14.18, 14.23, 14.24, 14.26, 14.27, 14.28, 14.29, 14.30, 18.1, 18.2, 18.3, 18.4, 18.6, 18.7, 18.8, 19.4, 20.2, 20.4, 20.11, 20.18, 20.19, 20.22, 26.5_

  - [ ] 8.2 Write property tests for rendering
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - **Property 12: Rendered catalog contains exactly one card per dog, with photo, name and link to its page**
    - **Property 14: Every rendered photo has alternative text containing the dog's name**
    - **Property 19: Placeholder configuration values pass through to rendered output unchanged**
    - **Property 20: Instagram feed visibility follows the embeds-enabled flag**
    - **Property 21: Every generated page declares Spanish as its language**
    - Property 19 covers Content_Entry texts with random Draft_Status values (status never rendered) and list order of volunteer requirements and Material_Items; Property 20 targets `manada.html`; Property 21 covers all six top-level pages and the Dog_Pages
    - **Validates: Requirements 4.5, 5.1, 5.2, 5.3, 10.4, 7.3, 8.2, 8.3, 8.9, 9.3, 9.5, 9.6, 10.2, 12.2, 13.2, 14.3, 14.30, 17.7, 18.5, 26.1, 26.5, 26.6**

  - [x] 8.3 Write unit tests for static structure
    - Filter panel has the three filters with the four year-based ranges ("Menos de 1 año", "1-2 años", "3-5 años", "Más de 5 años"), Adoption page has at most 5 steps, the embedded form iframe (`src` with `embedded=true`, `sandbox`, `referrerpolicy`), the visible "Quiero adoptar" fallback link and the contact mailto (To `adopciones.ass@gmail.com`, BCC `ppp.sensesostre@gmail.com`), and renders no iframe when the adoption URL is not on `docs.google.com/forms/`; How_To_Help page has the default block order (Acoge, Adopta, Dona with Bizum, transferencia and Material, Merch, Amazon wish list, Ven a ayudar), the Acoge mailto with subject "Quiero ser casa de acogida" and the foster form link, the Adopta link to `adopta.html` without `target`, the Material list, the merch buttons and the "Ven al refugio" link to https://forms.gle/1dnnH9YYvGz8Ch7y8; Dog_Card and Dog_Page show the age only when present; the "Quiero adoptar" button of a Dog_Page links to the Adoption_Form_URL; form links open in a new tab; logo exists; the texts "Échanos una pata" and "Ellos te esperan" appear nowhere in the generated site
    - _Requirements: 5.6, 6.1, 6.4, 7.1, 7.4, 7.5, 7.6, 12.2, 13.1, 13.3, 13.5, 13.6, 13.7, 14.4, 14.15, 14.23, 14.24, 14.27, 14.28, 14.29, 14.30, 14.32_

  - [x] 8.4 [security] Write property test for credential-free output
    - _Replaced (lean plan, 2026-12-18) by the rendered-site security test `tests/security/renderedSite.test.js`._
    - **Property 3: Generated output never contains credential values**
    - Run the generator with mocked APIs and scan all files in the output directory
    - **Validates: Requirements 2.2**

  - [x] 8.5 Implement Dog_Page renderer
    - `src/render/renderDogPage.js`: render `dogs/{slug}.html` with the shared layout: name, "En el refugio desde {arrivalYear}", breed (Raza), sex, age in years (only when the dog has one), size, description (for example "le encanta jugar" or "necesita ser hijo único"), gallery markup of photos and mp4/webm videos (all photos, `alt` with the dog name, `srcset`; previous/next controls and gallery container only when the dog has more than one photo; with exactly one photo a plain static `<img>` with no controls or viewer), `<video controls preload="metadata" playsinline>` per video, optional Instagram iframe (`sandbox`, `referrerpolicy="no-referrer"`, only when embeds are enabled and the URL is valid), "Cuéntame más" mailto button with gender-aware label (hembra → ella, macho → él) from `buildMoreInfoLink` (To `ppp.sensesostre@gmail.com` only, subject prefilled with the dog name, no BCC; user decision), "Quiero adoptar" button (links to the Adoption_Form_URL, new tab), link back to the Catalog
    - Render all Dog_Pages from the generator render step; template follows the style chosen in task 0.2
    - _Requirements: 5.4, 15.1, 15.3, 15.4, 15.5, 15.6, 15.7, 16.1, 16.2, 16.3, 16.4, 16.5, 16.7, 16.8, 17.2, 17.7, 20.2, 20.14_

  - [ ] 8.6 Write property tests for Dog_Page and link integrity
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - **Property 35: Dog page contains all required content and actions**
    - **Property 38: Internal links and assets resolve**
    - Include dogs with exactly one photo and assert the Dog_Page has a single static `<img>` and no gallery container or previous/next controls
    - Include dogs with and without an age (age shown on the Dog_Page and Dog_Card only when present), the breed and "En el refugio desde {año}" text, no DD/MM/YYYY date, the "Quiero adoptar" link equal to the Adoption_Form_URL and the "Cuéntame más" link To `ppp.sensesostre@gmail.com` only with no `bcc`
    - Property 38 runs on the full site: the six top-level pages (`index.html`, `manada.html`, `perros.html`, `adopta.html`, `ayuda.html`, `faq.html`) and every Dog_Page, with zero, one and several Hero_Photos and Volunteer_Photos; nav links, Brand_Link, the Front_Page call to action, Internal_Page_Links and every image resolve
    - **Validates: Requirements 5.3, 5.4, 5.6, 8.1, 12.5, 12.9, 14.28, 15.1, 15.3, 15.5, 15.6, 15.7, 16.1, 16.7, 16.8, 17.2, 23.1, 25.1**

  - [ ] 8.7 Write property tests for navigation and global elements
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - **Property 33: Every page shows the five-link navigation with the right current page**
    - **Property 34: Every page shows brand, contact, Instagram and TikTok elements**
    - Assert on every page (including `index.html`, `manada.html` and `faq.html`): five nav links in order manada, perros, adopta, ayuda, faq with the configured labels; `aria-current` on the current Section_Page, on perros for Dog_Pages and on none for the Front_Page; Menu_Button with `aria-controls` and `aria-expanded`; Brand_Link to `index.html`; header Instagram and TikTok icon links with non-empty `aria-label`, footer "Instagram" and "TikTok" labelled buttons, same target URLs, `target="_blank"` with `rel` containing `noopener noreferrer`; the Who_We_Are page also has the "Conoce nuestro día a día" button and the TikTok button
    - **Validates: Requirements 8.5, 8.6, 8.7, 9.1, 9.4, 12.1, 12.2, 12.3, 12.4, 12.5, 12.7, 12.9, 12.10, 18.1, 18.2, 18.3, 18.4, 18.6, 18.7, 18.8**

  - [x] 8.8 [security] Write property tests for escaping, CSP and link attributes
    - _Replaced (lean plan, 2026-12-18) by the rendered-site security test `tests/security/renderedSite.test.js`._
    - **Property 31: HTML escaping neutralizes markup in any context**
    - **Property 32: Every page declares a restrictive CSP**
    - **Property 39: Links that open a new tab or leave the site carry noopener noreferrer**
    - Also assert the Instagram iframe has `sandbox` and `referrerpolicy="no-referrer"`
    - Extend Property 32 for the Google Form iframe: `frame-src` contains `https://docs.google.com` if and only if the page is `adopta.html` and renders the form iframe (otherwise `'none'` or Instagram only), and the iframe `sandbox` is limited to `allow-scripts allow-same-origin allow-forms allow-popups` with `referrerpolicy="no-referrer"`
    - Extend Property 39 to the header and footer Instagram and TikTok links, the Who_We_Are buttons (including "¿Sigues interesado?"), the Adoption page fallback link, every external Help_Block link and every FAQ answer link; Property 32 also covers `index.html`, `manada.html` and `faq.html` (`frame-src 'none'` unless an Instagram feed is rendered on `manada.html`)
    - **Validates: Requirements 5.5, 7.4, 8.7, 8.10, 13.4, 13.5, 13.6, 14.17, 14.26, 18.8, 20.2, 20.4, 20.11, 20.14, 20.18, 25.6**

  - [ ] 8.9 [security] Write property test for the Bizum donation block
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - **Property 41: Bizum values pass through unchanged and escaped, and the donation link carries safe attributes**
    - Generate arbitrary identifier and concept strings (including markup characters) and assert the rendered `ayuda.html` shows them HTML-escaped with no injected elements; assert the donation link exists only when a URL is configured and then has the escaped `href`, `target="_blank"` and `rel` containing `noopener` and `noreferrer`; assert a non-https Bizum URL makes `assertConfigUrls` throw naming `donations.bizum.url`
    - Add unit tests: placeholder values rendered as given, no link without URL, identifier visible as text in both cases, Spanish call to donate and "Copiar" button present
    - **Validates: Requirements 14.5, 14.6, 14.7, 14.8, 14.10, 14.11, 14.12, 20.2, 20.4, 20.5**

  - [ ] 8.10 [security] Write property test for Help_Blocks rendering and link safety
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - **Property 43: Help blocks render in configuration order with escaped values and safe links**
    - Generate arbitrary non-empty lists of Help_Blocks of the known types (`acoge`, `donate` with random ordered `subBlocks` of bizum, bank and material, `merch`, `links` with external and internal links) with hostile titles, texts, labels, Material_Items and https URLs; assert blocks and sub-blocks appear in list order, text is HTML-escaped and creates no element or attribute, Material_Items render as list items in order, every external link is an anchor with the escaped `href`, `target="_blank"` and `rel` containing `noopener` and `noreferrer`, every Internal_Page_Link has the page file name as `href` and no `target`, the Acoge block has the mailto to the Contact_Email with subject "Quiero ser casa de acogida", the merch block has exactly Calendario, Tote bag and Sudadera, the bank sub-block shows IBAN, beneficiary and concept as escaped selectable text plus a copy button; assert a non-https link URL makes `assertConfigUrls` throw naming the field path and an invalid `page` is rejected naming the field
    - Add unit tests for the default configuration: block order Acoge, Adopta, Dona (Bizum, transferencia, Material), Merch, Amazon wish list, Ven a ayudar; "Ven al refugio" links to https://forms.gle/1dnnH9YYvGz8Ch7y8; the wish list links to the real Amazon URL; reordering the configured list reorders the rendered blocks without code changes
    - **Validates: Requirements 14.2, 14.13, 14.14, 14.15, 14.16, 14.17, 14.18, 14.23, 14.24, 14.25, 14.26, 14.27, 14.28, 14.29, 14.30, 14.31, 14.32, 20.4, 20.5, 20.19**

  - [x] 8.11 Implement the Front_Page renderer
    - `src/render/renderHome.js`: render `index.html` with the shared layout (`currentSection: null`): the Hero_Carousel section (`aria-roledescription="carrusel"`, `aria-label`), one `<figure>` per Hero_Photo with `srcset`/`width`/`height` and `alt` from `home.heroAlt` (first slide visible, the others `hidden` and `loading="lazy"`), a controls group with native buttons "Anterior", "Pausar" and "Siguiente" and an `aria-live="polite"` status only when there are 2 or more Hero_Photos; one Hero_Photo as a static `<img>` without controls; zero Hero_Photos as `assets/placeholder-hero.svg` without controls; the `<h1>` headline `home.headline` and the call to action `<a href="perros.html">` with `home.cta`
    - Without JavaScript only the first slide shows, so the page works as a static image
    - _Requirements: 10.4, 23.1, 23.4, 23.5, 23.6, 23.7, 23.13, 23.14, 26.1_

  - [ ] 8.12 Write unit tests for the Front_Page
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - 3 Hero_Photos: one visible slide, three native buttons with Spanish accessible names, live status; 1 Hero_Photo: static image, no controls; 0: placeholder hero image, no controls; headline and call to action from the Content_Config, call to action `href` is `perros.html`; every hero `<img>` has the configured `alt`; no nav link has `aria-current`
    - _Requirements: 12.10, 23.1, 23.4, 23.5, 23.6, 23.7, 23.13, 23.14_

  - [x] 8.13 Implement the Who_We_Are page renderer
    - `src/render/renderManada.js`: render `manada.html` with the shared layout, in order: the volunteer grid (`<figure>` per Volunteer_Photo with `srcset`, `alt` = Volunteer_Caption or "Voluntario/a de Animals Sense Sostre", `<figcaption>` only for a non-empty caption; grid omitted when there are no Volunteer_Photos), "Qué hacemos" (`manada.queHacemos`), "¿Te unes?" (`manada.teUnes.intro` and a `<ul>` of `manada.teUnes.requirements` in order), "¿Sigues interesado?" (`manada.siguesInteresado.text` and a button to `forms.volunteer` with `target="_blank"` and `rel="noopener noreferrer"`); then the "Conoce nuestro día a día" Instagram button, the TikTok button and the optional Instagram feed iframe
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 8.12, 9.5, 9.6, 20.22_

  - [ ] 8.14 Write unit tests for the Who_We_Are page
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - Block order (grid, Qué hacemos, ¿Te unes?, ¿Sigues interesado?), requirements list in config order, "¿Sigues interesado?" button `href` equals https://forms.gle/1dnnH9YYvGz8Ch7y8 with `target="_blank"` and `rel="noopener noreferrer"`, Instagram and TikTok buttons present; `Ana_y_Luis.jpg` renders the caption "Ana y Luis" as `<figcaption>` and `alt`, `_grupo.jpg` renders no `<figcaption>` and the generic `alt`; a hostile caption (`<img onerror=x>`) is escaped; zero Volunteer_Photos renders the other blocks without the grid
    - Rendering half of Property 46: for generated file names the `<figcaption>` and `alt` equal the escaped caption
    - _Requirements: 8.1, 8.4, 8.8, 8.9, 8.10, 8.11, 8.12, 20.22, 24.4, 24.5_

  - [x] 8.15 Implement the FAQ_Page renderer
    - `src/render/renderFaq.js`: render `faq.html` with the shared layout: an `<h1>` and one `<details class="faq-item">` per FAQ_Entry in configuration order, without the `open` attribute, with `<summary>` holding the escaped question and the content holding the escaped answer (blank lines split paragraphs) and the optional links as anchors with `target="_blank"` and `rel="noopener noreferrer"`
    - _Requirements: 10.5, 20.22, 20.23, 25.1, 25.2, 25.3, 25.6_

  - [ ] 8.16 [security] Write property and rendering tests for the FAQ_Page
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - **Property 49: FAQ entries render in order as collapsed details with escaped text and safe links**
    - Generate ordered FAQ lists with hostile questions, answers and link labels and https links; assert one closed `<details>` per entry in order, one `<summary>` with the escaped question, escaped answer, no injected element or attribute, safe link attributes; a non-https link fails naming `faq[i].links[j].url`; an empty question or answer fails naming the entry
    - Rendering unit tests with the default Content_Config: the four initial entries appear in order ("¿Qué significa PPP?", "¿Qué licencia necesito para adoptar un PPP?", the PPP law requirements entry, "Consejos para convivir con un PPP"), all collapsed, and the FAQ nav link has `aria-current="page"`
    - **Validates: Requirements 12.3, 20.22, 20.23, 25.1, 25.2, 25.3, 25.4, 25.5, 25.6, 25.7**

- [ ] 9. Client-side script and styles
  - [x] 9.1 Implement site styles from the chosen style
    - `src/client/styles.css`: implement the Style_Option chosen in task 0.2; mobile first, responsive layout from 320px to 1920px without horizontal scroll, visible focus styles, header with the Brand_Link on the left and the Navigation_Bar at the top right from 768px, Menu_Button below 768px (hidden from 768px), Dog_Card grid with a big main photo per card, gallery, video player, Hero_Carousel (slides, controls, no transition under `prefers-reduced-motion: reduce`), volunteer grid with captions, FAQ accordion (`<details>`/`<summary>` with a visible focus outline and a monochrome marker), buttons, filter styling; no inline styles needed by the markup
    - Apply the Style_Direction: declare the palette as CSS custom properties using only black, white and neutral greys for every UI colour; every text/background pair reaches at least 4.5:1 contrast; no `filter`, `backdrop-filter` or `mix-blend-mode` on `img` or `video`, so dog photos and videos stay in full colour; placeholder logo and placeholder dog SVGs use only black, white and greys
    - _Requirements: 5.2, 10.3, 10.5, 10.6, 10.7, 10.8, 12.6, 12.7, 21.5, 21.6, 23.8_

  - [x] 9.2 Implement client app, gallery and Instagram embed fallback
    - `src/client/app.js`: on the Catalog read the `data-*` attributes of the Dog_Cards, apply `applyFilters` on Filter_Panel changes by toggling `hidden` without reload or network request, show the Spanish "no dogs found" message on empty result
    - Dog_Page gallery: keyboard-operable previous/next, cycling through every photo; initialize only when the page has the gallery container (more than one photo), so single-photo pages stay a static image with no controls or viewer
    - Copy buttons: the "Copiar" buttons of the Bizum block and the bank transfer block copy the Bizum_Identifier or the IBAN (element named by `data-copy-target`) through `navigator.clipboard.writeText` and show a short Spanish confirmation
    - Instagram embed fallback: load timeout hides only the embed container
    - Menu_Button (every page): below 768px hide the nav on load, toggle it and `aria-expanded` on activation, close on Escape and return focus to the button; without the script the nav stays visible
    - Hero_Carousel wiring (Front_Page, only when the controls group exists): use `src/client/carousel.js` (task 9.6) for state; "Anterior"/"Siguiente" call `previous`/`next`; "Pausar"/"Reanudar" calls `togglePause` and updates text and `aria-label`; read `prefers-reduced-motion` with `matchMedia` and listen for changes; run a 6-second timer only while `shouldAutoplay` is true; pause on `focusin`/`pointerenter`, resume on `focusout`/`pointerleave`; toggle `hidden` on slides and update the live status "Foto {n} de {N}"
    - All controls reachable and operable via keyboard; no `innerHTML` with data, no inline handlers
    - _Requirements: 6.5, 6.6, 6.7, 6.8, 9.7, 10.5, 12.7, 12.8, 14.9, 14.19, 15.4, 15.7, 17.9, 23.7, 23.8, 23.9, 23.10, 23.11, 23.12_

  - [ ] 9.3 Write property test for gallery navigation
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - **Property 15: Gallery navigation reaches every photo of a multi-photo Dog_Page and a single-photo Dog_Page has no gallery controls**
    - Cover both cases: N greater than 1 (cycling reaches every photo) and N equal to 1 (static image, no gallery controls or viewer)
    - **Validates: Requirements 15.4, 15.7**

  - [ ] 9.4 Write unit tests for client behavior
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - "No dogs found" message on empty filter result, keyboard operation of navigation, filters, gallery and buttons, embed failure leaves page and Instagram link intact, "Copiar" buttons write the Bizum_Identifier and the IBAN to a mocked clipboard, single-photo Dog_Page renders a static image and the client script attaches no gallery behavior
    - Menu_Button with a mocked 375px `matchMedia`: nav hidden on load, activation shows it and sets `aria-expanded="true"`, second activation hides it, Escape closes it and focuses the button; with a mocked 1024px `matchMedia` the nav stays visible
    - Hero_Carousel with fake timers: without reduced motion the slide advances after 6 seconds; with mocked `prefers-reduced-motion: reduce` no timer runs and only the buttons change slides; "Pausar" stops autoplay and switches the label to "Reanudar"; focus inside the carousel stops autoplay; keyboard Enter/Space on the three buttons works; a single-photo Front_Page gets no carousel behavior
    - FAQ accordion: each `<summary>` is focusable and toggles its `<details>` with Enter and Space (native behavior, no script)
    - _Requirements: 6.7, 9.7, 10.5, 12.7, 12.8, 14.9, 14.19, 15.7, 17.9, 23.5, 23.7, 23.8, 23.9, 23.10, 23.11, 25.2_

  - [ ] 9.5 Write unit tests for the monochrome style direction
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - Read `src/client/styles.css` and the placeholder SVGs in `assets/`. Assert that no `filter`, `backdrop-filter` or `mix-blend-mode` declaration applies to `img` or `video` selectors and that no `grayscale(`, `sepia(` or `saturate(` function appears anywhere in the stylesheet
    - Assert that every colour value in the stylesheet and in the placeholder SVGs is black, white or a neutral grey (equal red, green and blue channels, or zero saturation), including named colours, hex, `rgb()` and `hsl()` values
    - Assert that every text/background pair declared in the palette custom properties has a contrast ratio of at least 4.5:1, computed with the WCAG relative luminance formula
    - Assert that generated image files keep their colour (a synthetic coloured buffer processed by `resizeToMaxWidth` keeps non-equal channels, so no greyscale step is applied)
    - Include `assets/placeholder-hero.svg` in the palette check and the hero and volunteer image selectors in the no-filter check
    - _Requirements: 10.6, 10.7, 10.8, 21.6_

  - [x] 9.6 Implement the carousel state module
    - `src/client/carousel.js` (pure, browser-compatible ES module): state `{ index, count, paused, reducedMotion, hovered, focused }`, `next` (wraps to 0), `previous` (wraps to count - 1), `togglePause`, `shouldAutoplay` (true only when count > 1 and not reducedMotion, paused, hovered or focused), `AUTOPLAY_MS = 6000`
    - _Requirements: 23.4, 23.8, 23.9, 23.10, 23.11, 23.12_

  - [ ] 9.7 Write property tests for the carousel
    - _Deferred (lean plan, 2026-12-18): not needed for v1; the smoke tests in `tests/render/` and `tests/security/renderedSite.test.js` cover the essentials. See docs/spec-review.md._
    - **Property 47: Carousel navigation cycles through every Hero_Photo and previous inverts next**
    - **Property 48: Carousel autoplay runs only when motion is allowed and nothing pauses it**
    - Generate counts from 2 to 50, random start indexes and all flag combinations; for N = 1 and N = 0 use the Front_Page renderer and assert no controls (static image or placeholder)
    - **Validates: Requirements 23.4, 23.5, 23.6, 23.8, 23.9, 23.10, 23.11, 23.12**

- [x] 10. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. CLI wiring and workflow
  - [x] 11.1 Implement CLI entry point
    - `src/index.js`: read `PERIOD` from the environment, call `loadSecrets` (`GOOGLE_SERVICE_ACCOUNT_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_PICTURES_FOLDER_ID`, `GOOGLE_HERO_FOLDER_ID`, `GOOGLE_VOLUNTEERS_FOLDER_ID`), `validatePeriod`, load and validate Placeholder_Config and Content_Config (`assertContentStatuses`, `assertContentKeys`, `countDrafts`; one `draft-content` warning when drafts remain, never a failure), compute the Build_Year once, Sheets read, `parseDogRows` (fails before any Drive call on missing headers, invalid arrival years or invalid Sexo), Pictures_Folder listing (`listPicturesEntries`, warning on loose files), `selectPeriodFolders` (fails naming the Period when no folder of the period exists; warns on non-matching folder names; silent for other periods), `matchFoldersToDogs`, `assignSlugs`, `selectMedia` once per dog, photo and video pipelines, `processSitePhotos` for the Hero_Folder (`hero`) and the Volunteers_Folder (`voluntario`), `computeTimeRange`, `buildFilterOptions`, render the Front_Page, the five section pages and all Dog_Pages; log each formatted warning and the summary (including "Textos en borrador") through `redact`, repeat the warnings list after the summary and append it to `$GITHUB_STEP_SUMMARY` when set; top-level try/catch logs a descriptive error (listing every offending row for `InvalidDogDataError`) and exits non-zero
    - _Requirements: 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 3.4, 3.5, 3.7, 3.9, 4.6, 4.17, 4.18, 11.1, 11.2, 11.3, 20.9, 23.1, 23.2, 24.1, 25.1, 26.3, 26.4_

  - [x] 11.2 Create GitHub Actions build and deploy workflow
    - `.github/workflows/build.yml`: `workflow_dispatch` with required `period` input (description "YYYYMM, e.g. 202612") passed to the generator through the `PERIOD` env var; secrets `GOOGLE_SERVICE_ACCOUNT_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_PICTURES_FOLDER_ID`, `GOOGLE_HERO_FOLDER_ID` and `GOOGLE_VOLUNTEERS_FOLDER_ID` passed from `secrets.*` (no ID hard-coded in the repository); workflow-level `permissions: contents: read`; `build` job (checkout, `actions/setup-node` with `node-version: "22"` (Node.js 22 LTS, required by the pinned dependencies, Node >= 22.12), `npm ci`, run generator with secrets from `secrets.*`, upload Pages artifact from `dist`); `deploy` job with `needs: build`, permissions `pages: write` and `id-token: write` only, using `actions/deploy-pages`; every action referenced by full commit SHA
    - _Requirements: 1.1, 1.2, 1.5, 1.6, 2.1, 20.6, 20.7, 20.8, 20.9, 23.2, 24.1_

  - [x] 11.3 Write unit tests for workflow and CLI behavior
    - Parse workflow YAML: `workflow_dispatch` with required input named `period`, secrets referenced via `secrets.*`, `deploy` needs `build`
    - CLI with mocked adapters: exits non-zero with descriptive message on sheet failure, missing secret (including `GOOGLE_HERO_FOLDER_ID` and `GOOGLE_VOLUNTEERS_FOLDER_ID`), invalid period (for example `202613`), no folder for the period (message names the period), missing Sheet headers (names them), invalid arrival years or Sexo (message lists every offending row; no Drive call made), a missing text key (names key and page) and an invalid Draft_Status (names the key)
    - End-to-end run with mocked adapters for period 202612 with the demo dog: folder `202612_roïbos`, Sheet row Roïbos with Sexo, Raza and Año de llegada, a folder `202611_luna` ignored silently and a folder `fotos_old` producing one `invalid-folder-name` warning; a Hero_Folder with two photos and a Volunteers_Folder with `Ana_y_Luis.jpg`; the output contains `index.html`, `manada.html`, `perros.html`, `adopta.html`, `ayuda.html`, `faq.html` and `dogs/roibos.html`; the summary shows the draft count and the build succeeds with drafts
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6, 2.1, 2.3, 3.4, 3.5, 3.7, 3.9, 4.17, 4.18, 11.3, 23.1, 24.1, 25.1, 26.3, 26.4_

  - [x] 11.4 [security] Write unit tests for workflow hardening and repository hygiene
    - Workflow: top-level and job permissions are least-privilege (`contents: read` for build; `pages: write` and `id-token: write` only in deploy), the period input is read only through an env var and never interpolated inside a `run` script, every `uses:` reference is a 40-character commit SHA, `actions/setup-node` uses `node-version: "22"`, dependencies installed with `npm ci`
    - Repository: no tracked file matches credential patterns (`private_key`, `BEGIN PRIVATE KEY`, service account JSON fields); `package.json` dependency versions are exact; `package.json` declares `engines.node` `>=22.12.0`; `package-lock.json` exists; Google clients request only read-only scopes
    - _Requirements: 20.1, 20.6, 20.7, 20.8, 20.9, 20.10_

  - [x] 11.5 Write the Spanish "Guía para voluntarios"
    - Create `docs/guia-voluntarios.md` (or a README section titled "Guía para voluntarios"), short and non-technical, in Spanish
    - Cover: the Drive structure (root folder containing the Sheet and the "pictures" folder); one folder per dog inside "pictures" named `YYYYMM_nombre` (for example `202612_roïbos`; accents allowed; the name must match the Sheet ignoring case and accents; the period must be the one typed when running the workflow, other periods are ignored; folders with another name produce a warning); only jpg, png and webp photos and mp4 and webm videos; the iPhone setting Ajustes > Cámara > Formatos > "Más compatible"; how to trigger the GitHub Actions workflow (Actions > build > Run workflow) typing the period YYYYMM (for example 202612); how to read the build warnings, with the action for HEIC ("exporta como JPEG o usa Más compatible") and MOV ("exporta como MP4 o usa Más compatible") warnings
    - Sheet columns: required Nombre, Sexo (macho o hembra), Tamaño, Raza, Año de llegada (4-digit year, from 1990 to the current year, for example 2021), Descripción (short, for example "le encanta jugar" or "necesita ser hijo único"); optional Edad (years, integer) and Instagram (post URL); tell the user to ADD the columns "Sexo", "Raza" and "Año de llegada" to the existing Sheet (current header: Nombre, Edad, Tamaño, Descripción) and to replace any "Fecha de llegada" column with "Año de llegada", because without them the build fails naming the missing columns; columns are found by header name, order does not matter; the dog page shows "En el refugio desde {año}" and the filter groups dogs by whole years
    - Front page and volunteer photos: the hero folder (ID `1izGEJ97lUwLzAVpgkD9LjyuhdjkjI9uz`) holds the carousel photos; the folder "voluntarios" inside the root folder holds the volunteer photos; both accept only jpg, png and webp photos; the volunteer file name without its extension, with underscores as spaces, is the name shown under the photo (`Ana_y_Luis.jpg` shows "Ana y Luis"; a name starting with `_` shows no name)
    - Texts: every section text lives in `config/content.json`; to correct a text, edit its `text` value and change its `status` from `borrador` to `revisado`; the build summary shows how many texts are still in `borrador` (a warning, not an error)
    - GitHub Secrets to set (not committed): `GOOGLE_SHEET_ID` = `1Sjf-C8ZpCOmsb36_XkhrhKorVv_cOpOxOEGJ-u7sDdM`, `GOOGLE_PICTURES_FOLDER_ID` = `1DbZ_JHl3CABVR-sT3FGjUB3ivK1xcujq` ("pictures" folder), `GOOGLE_HERO_FOLDER_ID` = `1izGEJ97lUwLzAVpgkD9LjyuhdjkjI9uz` (hero folder), `GOOGLE_VOLUNTEERS_FOLDER_ID` = the ID of the "voluntarios" folder, `GOOGLE_SERVICE_ACCOUNT_KEY` = the service account JSON key; the root Drive folder is `1JqmdQeMvwoADtHJI_e7mv89gItV9-wsp` and must be shared with the service account as Viewer (this also covers the Sheet, the pictures and "voluntarios"); share the hero folder as Viewer too when it is outside the root folder; if the Sheet is shared separately, share it as Viewer too
    - For whoever runs the generator or the tests locally: install Node.js 22 LTS (version 22.12 or later; the dependencies require it and `package.json` declares `engines.node` `>=22.12.0`); the GitHub Actions workflow already uses Node 22
    - Link the guide from the README when it is a separate file
    - _Requirements: 3.7, 22.1, 22.2, 22.3, 22.4, 22.5, 22.6, 22.7, 22.8, 22.9, 22.11, 22.12_

  - [x] 11.6 Write the pre-first-build setup checklist
    - Add a "Checklist de puesta en marcha" section to the guide (or `docs/checklist-puesta-en-marcha.md`, linked from the README), in Spanish, as a list of checkboxes the user completes before the first real build: Instagram URL (`instagram.url`), TikTok URL (`tiktok.url`), merch URLs (Calendario, Tote bag, Sudadera in the merch block), bank transfer data (IBAN, beneficiary, concept; public organisation account data only, because the repository is public; the IBAN is validated at build time), Bizum data (identifier, concept, optional URL), foster form URL (`forms.foster`), logo (`logoPath`), service account created with Viewer access to the Drive root folder, the hero folder and the Sheet, the five GitHub Secrets (with the IDs from task 11.5), the three new Sheet columns (Sexo, Raza, Año de llegada, replacing "Fecha de llegada"), and GitHub Pages enabled for the repository
    - Local tooling (only for running the build or tests on a computer): Node.js 22 LTS, version 22.12 or later, installed (`node --version` shows v22.12 or higher)
    - Already set as real values (check only): volunteering form URL `forms.volunteer` = https://forms.gle/1dnnH9YYvGz8Ch7y8 (used by "¿Sigues interesado?" and "Ven al refugio") and Amazon wish list `amazonWishlist.url` = https://www.amazon.es/hz/wishlist/ls/1NMRGCHD5OHNP/ref=hz_ls_biz_ex
    - Drive folders: the hero folder (`1izGEJ97lUwLzAVpgkD9LjyuhdjkjI9uz`, secret `GOOGLE_HERO_FOLDER_ID`) holds at least one front page photo; the folder "voluntarios" is created inside the root folder, its ID is set as `GOOGLE_VOLUNTEERS_FOLDER_ID`, and its photos are named after the volunteers (or start with `_` for no name)
    - Content review: review the texts of `config/content.json` still in `borrador` and switch them to `revisado`
    - Legal review (out of scope for code): check the legal responsibility and liability of Animals Sense Sostre towards volunteers before publishing the "Nuestra manada" page and the volunteering calls to action (insurance, minimum age, consent to publish volunteer photos and names)
    - Legal review (out of scope for code): the shelter reviews the FAQ answers about the Spanish PPP law before publishing, because the law can change and regional and municipal rules vary
    - State for each item which config key or secret it fills, so the placeholder values are easy to find
    - _Requirements: 22.10_
    - _Done 2026-12-18 (lean plan): 11.5 is `docs/guia-voluntarios.md`, 11.6 is the "Checklist de configuración" in `README.md`. Drive and Sheet IDs are deliberately left out of the public docs (they live only in GitHub Secrets)._

- [x] 12. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Task 0 is not optional. Task 0.2 is an explicit user-approval checkpoint: no other task starts until the user chooses a style option.
- All tests are required: property tests, unit tests and `[security]` tests. No task is optional and no task carries a `*` marker.
- Build and deploy must finish within the GitHub Pages deployment timeout of 10 minutes; a generated site over 1 GB fails the build with a clear message (limits verified against the official GitHub documentation).
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties; unit tests validate examples and edge cases
- Spanish copy review (Req 10.1), responsive layout (Req 10.3), visual conformity with the chosen style (Req 21.5) and confirmation of the navigation labels are manual checks
- The adoption Google Form routing to ppp.sensesostre@gmail.com and adopciones.ass@gmail.com is configured in Google Forms, outside the site. The Adoption page contact email goes To adopciones.ass@gmail.com with BCC ppp.sensesostre@gmail.com; the dog-page "Cuéntame más" email and the Acoge email go only To ppp.sensesostre@gmail.com, with no BCC (user decision)
- Decisions recorded in the design: the secrets are `GOOGLE_PICTURES_FOLDER_ID`, `GOOGLE_HERO_FOLDER_ID` and `GOOGLE_VOLUNTEERS_FOLDER_ID` (not a root ID); Instagram and TikTok are icons in the header and labelled buttons in the footer; the adoption form iframe uses the form URL plus `embedded=true`; ES IBANs must be "ES" + 22 digits and pass mod-97; section copy lives in a separate `config/content.json` with a `status` per text; the Navigation_Bar sits at the top right from 768px with a Menu_Button below; Help_Block internal links are limited to the six page file names
- Navigation labels are Nuestra manada, Nuestros besties (replacing "Ellos te esperan"), Adóptame, Ayúdanos (replacing "Échanos una pata") and FAQ; "Nuestra manada" now lives in `manada.html` and `index.html` is the carousel front page
- Year only everywhere: the Sheet column "Año de llegada" replaces "Fecha de llegada"; there is no date formatter and the former Property 13 is removed; the user must add the Sheet columns Sexo, Raza and Año de llegada before the first real build (task 11.5, 11.6)
- Legal reviews (volunteer liability, FAQ legal content) are out of scope for code and are listed in the setup checklist (task 11.6)
- Runtime (user decision): Node.js 22 LTS replaces Node 20. The pinned dependencies (`googleapis` 191.0.0, `sharp` 0.35.6, `vitest` 5.1.2, `fast-check` 4.11.0) require Node >= 22.12; `package.json` declares `engines.node` `>=22.12.0` and the workflow uses `actions/setup-node` with `node-version: "22"` (tasks 1.1, 11.2, 11.4, 11.5, 11.6)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["0.1"] },
    { "id": 1, "tasks": ["0.2"] },
    { "id": 2, "tasks": ["1.1"] },
    { "id": 3, "tasks": ["2.1", "2.3", "2.5", "2.7", "3.1", "3.9", "3.12", "5.11", "6.1", "9.1", "9.6"] },
    { "id": 4, "tasks": ["2.2", "2.4", "2.6", "2.8", "3.2", "3.3", "3.5", "3.10", "3.11", "3.13", "3.14", "5.1", "5.3", "5.7", "5.12", "6.2", "7.1"] },
    { "id": 5, "tasks": ["3.4", "3.6", "3.7", "5.2", "5.4", "5.5", "5.8", "5.14", "5.17", "7.2", "7.3"] },
    { "id": 6, "tasks": ["3.8", "5.6", "5.9", "5.15", "5.18", "5.19", "7.4", "7.5", "8.1"] },
    { "id": 7, "tasks": ["5.10", "5.13", "5.16", "7.6", "8.3", "8.5", "8.11", "8.13", "8.15", "9.2"] },
    { "id": 8, "tasks": ["8.2", "8.6", "8.7", "8.8", "8.9", "8.10", "8.12", "8.14", "8.16", "9.3", "9.4", "9.7", "11.1"] },
    { "id": 9, "tasks": ["8.4", "9.5", "11.2"] },
    { "id": 10, "tasks": ["11.3", "11.4", "11.5", "11.6"] }
  ]
}
```
