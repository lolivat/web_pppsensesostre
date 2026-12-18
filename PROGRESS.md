# PROGRESS (handoff log)

Read this first, then `SPEC-SUMMARY.md`. Never load the full `.kiro/specs/` files. Plan: "Lean task order" in `docs/spec-review.md`.

## Status
- Steps 1-10 of the lean plan are done. All v1 implementation tasks are ticked; only deferred test tasks (8.x, 9.x) remain unticked on purpose.
- Next: step 11, **owner hand-off and go-live** (owner only, see "Owner actions" below). Agents must not deploy to production or change domains/DNS without the owner's OK.

## Log
### Step 1: housekeeping
- Ticked tasks 5.10, 5.13, 5.16, 7.6, 8.3 (tests already existed and pass), checkpoint 4 and parents 5 and 7.
- Added `SPEC-SUMMARY.md` (one page) and this file.
- Set the real Instagram URL in `config/placeholders.json` (owner decision D5).
- Tests: 54 files, 364 tests, all pass.

### Steps 2-3: demo data mode and CLI (task 11.1)
- `demo/` fixtures (2 fictional dogs, colour-block images marked DEMO, one mp4 with a fake location tag) and `src/data/demoAdapters.js` (local Sheets/Drive stand-ins).
- `src/build.js` (`runBuild`, adapters injected) and `src/index.js` (CLI; `--demo` or `DEMO=true` uses the fixtures). Scripts: `npm run build`, `npm run build:demo`.
- `tests/build.e2e.test.js`: demo build end to end, invalid period, missing secrets, key never printed.

### Step 4: privacy fixes
- `volunteerGrid.enabled` in `config/placeholders.json` (default `false`, validated, documented in the schema). While off, the build does not even download the volunteer photos.
- `adopta.html`: Google Form iframe removed; only the "Quiero adoptar" link (new tab). CSP `frame-src 'none'`; `docs.google.com` removed from the allowed frame origins.
- New `src/domain/placeholder.js` (`isPlaceholder`): header/footer/manada TikTok links, merch block, foster form link, Bizum and bank rows are hidden while their values contain "placeholder". Tests use `tests/helpers/exampleConfig.js` to still check the markup with example values.

### Step 5: video metadata
- `src/images/stripVideoMetadata.js`: `ffmpeg -map_metadata -1 -map_chapters -1 -c copy -fflags +bitexact`. If it fails the video is skipped with a `video-metadata-failed` warning (never published with metadata). Worked on the first try.
- `tests/images/stripVideoMetadata.test.js` checks with ffprobe that the demo video's fake GPS location and title are gone; the e2e test checks the published bytes.
- Fixed a pre-existing flaky property test (`outputPaths`): duplicate dog names in the generator.

### Step 6: period fix
- `selectPeriodFolders` now keeps, per dog (normalized name), the latest `YYYYMM_<dog>` folder with period <= build period; later folders are ignored. Fails only when no folder of the period or earlier exists.
- `tests/matching/periodFolders.property.test.js` (old semantics) removed and replaced by unit tests; task 5.4 annotated.

### Step 7: rendered-site security test
- `tests/security/renderedSite.test.js` builds the demo site with a hostile third dog and checks every page: strict meta CSP, no iframe, no inline script/style/handlers, escaping, external links https + `rel`, every internal reference resolves, no credentials/secret names/placeholder links, no volunteer photos.
- `tasks.md`: 8.4 and 8.8 ticked as replaced by it; 8.2, 8.6, 8.7, 8.9, 8.10, 8.12, 8.14, 8.16, 9.3, 9.4, 9.5, 9.7 marked deferred; checkpoint 10 ticked.

### Step 8: workflows (tasks 11.2, 11.3, 11.4)
- `.github/workflows/build.yml`: manual `workflow_dispatch` with `period` (required) and `demo` (boolean). Build job: `contents: read`, secrets only via `secrets.*` into env, `PERIOD` only via env, `npm ci`, ffmpeg ensured, uploads `dist` with `upload-pages-artifact`. Deploy job: `needs: build`, only `pages: write` + `id-token: write`, environment `github-pages` (owner = required reviewer, so every deploy waits for approval), `deploy-pages`.
- `.github/workflows/test.yml`: `npm ci && npm test` on pull requests and pushes to main. `.github/dependabot.yml`: npm + github-actions weekly.
- All actions pinned by full SHA (checkout v7.0.1, setup-node v7.2.0, upload-pages-artifact v5.0.1, deploy-pages v5.0.1; SHAs read with `git ls-remote`).
- `.gitignore` now covers `.env*`, `*.pem`, `*.p12`, `*.key`, service-account/credentials JSON.
- `tests/security/workflowHardening.test.js` (11.4 + the workflow part of 11.3; the CLI part of 11.3 is in `tests/build.e2e.test.js`).
- The GitHub Actions API is blocked from the agent session: the workflows were pushed but never run by an agent. The first run (and its result) must be checked by the owner in the Actions tab.

### Step 9: accessibility
- Ran Lighthouse 12 (accessibility only, default mobile emulation, headless Chrome) on the local demo build (`npm run build:demo`, served with `python3 -m http.server`).
- Before: all pages 100 except `adopta.html` 98 (heading-order: step titles were `h3` right after the `h1`). Fixed: step titles are `h2`. After: **every page 100** (index, manada, perros, adopta, ayuda, faq, both dog pages).
- The preview deploy itself could not be run by the agent (Actions API blocked): the owner runs `build` with `demo: true` to see it online.

### Step 10: docs (tasks 11.5, 11.6)
- `docs/guia-voluntarios.md`: plain-Spanish guide (privacy rule "solo fotos donde no se pueda identificar a personas", Sheet columns, Drive folders, formats/iPhone, texts, placeholders, how to run `build` and approve the deploy, warnings table).
- `README.md` (Spanish): how to update content, how to redeploy, "Checklist de configuración", developer commands.
- `INSTALL.md`: removed outdated statements (no repo/lockfile, single test file, no video tools), added ffmpeg (optional) and the demo build.
- Final checkpoint 12 ticked: 57 test files, 401 tests, all pass.

## Owner actions (step 11)
1. Go through the "Checklist de configuración" in `README.md` (secrets, sharing as Viewer with the service account, Pages source = GitHub Actions, required reviewer on `github-pages`, Dependabot alerts).
2. Run Actions > build with `demo` checked to preview, approve the deploy, and check the run went green (agents could not run or inspect Actions).
3. Fill in the real values in `config/placeholders.json` (TikTok, foster form, merch, Bizum, association IBAN, logo) when available; review `config/content.json` drafts and the PPP-law FAQ.
4. Run a real build with the current period and approve the deploy: that is the first public go-live.

## Decisions
- D1 (owner): period logic lists all dogs; each dog uses its latest `YYYYMM_<dog>` folder with period <= build period.
- D2 (owner): volunteer photo grid with names is off in v1 (config flag, default false).
- D3 (owner): videos included in v1 with metadata stripped (`ffmpeg -map_metadata -1 -c copy`).
- D4 (owner): v1 domain is `lolivat.github.io/web_pppsensesostre`.
- D5 (owner): Instagram URL is `https://www.instagram.com/ppp.sensesostre/`; IBAN, Bizum, TikTok, foster form, merch and logo stay placeholders, and links with placeholder values are hidden.
- D6: no new property-based tests; one rendered-site security test (step 7) replaces the queued test tasks, which are marked deferred in `tasks.md`.

- D7: the demo build defaults to period 202612; `PERIOD` overrides it. Output dir is `dist` (`OUT_DIR` overrides).
- D8: the build deletes and recreates `dist/` on each run so stale media never ship.

- D9: placeholder detection = value contains "placeholder" (any case). The Bizum block is hidden while its identifier is a placeholder; the bank block while the IBAN or beneficiary is.
- D10: if a merch/links block has no real link left, the whole block is hidden.
- D11: `ffmpeg` comes from the GitHub runner image (preinstalled on ubuntu-latest); no npm dependency added.

- D12: the demo build is deployable through the same workflow (`demo: true`), so the owner can preview the site before the real data is ready. It shows fictional dogs marked [DEMO].

## Blockers
- None.
