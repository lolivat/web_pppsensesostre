# Spec review (Phase 2): PPP Sense Sostre website

Reviewed 2026-12-18 on `main` (`4e0e095`). Read-only review: no spec or code was changed.

## Summary

- **The building blocks are done and solid; the site does not exist yet.** All 364 tests pass (54 files), but there is no `src/index.js` entry point and no `.github/workflows/`, so nothing generates `dist/` or deploys. About 2 implementation tasks (11.1 CLI, 11.2 workflow) separate the code from a first preview.
- **"~6 unticked" is misleading.** Kiro uses `[-]` (in progress) and `[~]` (queued) as well as `[ ]`. 25 leaf tasks plus 3 checkpoints are not done. 5 of them (5.10, 5.13, 5.16, 7.6, 8.3) already have passing test files and only need ticking; most of the rest are extra test tasks.
- **Free: OK. Safe: three real issues.** The volunteer photo grid with names conflicts with the "no identifiable volunteers" rule (High). Videos are published without stripping metadata, so GPS location can leak (High). The embedded Google Form loads Google cookies on the adoption page (Med).
- **A logic flaw in the period design:** a build for period `YYYYMM` publishes every dog in the Sheet but only downloads photos from folders of that one month, so dogs from earlier months lose their photos on each new build. This needs an owner decision (see open questions).
- **The specs burn tokens:** 337 KB (about 85k tokens) of specs, where each rule is stated 4 to 6 times, were reloaded for 289 Kiro task runs across 89 tasks, and half the tasks are test tasks. From now on, agents should read a one-page `SPEC-SUMMARY.md` plus `PROGRESS.md` and never load the full specs.

## What the site is

A Spanish-only static site generator (Node 22) for a PPP (potentially dangerous breeds) dog shelter, deployed to GitHub Pages.

| Part | How |
|---|---|
| Pages | `index.html` (hero carousel), `manada.html` (volunteers, what we do, join form), `perros.html` (filterable dog catalog), `adopta.html` (steps plus an embedded Google Form), `ayuda.html` (help blocks: foster, adopt, Bizum/IBAN/material, merch, Amazon wish list, volunteer), `faq.html`, and `dogs/<slug>.html` per dog (gallery, videos, mailto, adopt button) |
| Dog data | A private Google Sheet (Nombre, Sexo, Tamaño, Raza, Año de llegada, Descripción, plus optional Edad and Instagram), read with a service account (`googleapis`, read-only scopes) |
| Media | A private Drive folder `pictures/YYYYMM_<dog>/`, plus hero and `voluntarios` folders. Photos go through `sharp` (decode check, auto-orient, metadata stripped, 4 widths, q90). Videos (mp4/webm, ≤100 MiB) are copied as they are |
| Site text | `config/content.json` (draft/reviewed status per text) and `config/placeholders.json` (links, emails, Bizum, IBAN placeholders) |
| Build | Intended: a manual `workflow_dispatch` with a `period` input, secrets as env vars, `dist/` deployed with `actions/deploy-pages`. **Not written yet** |
| Client | `app.js` (filters, gallery, menu, carousel, copy buttons) and `styles.css` (chosen style: option 3, alternating black and white), with a meta CSP and no inline scripts or styles |

## Real progress

**Tests:** `npm ci` + `npm test` → **54 files, 364 tests, all passed, 0 failed** (about 15 s).

**Build/deploy:** no entry point (`src/index.js` is missing), no `.github/workflows/`, no Dependabot config, no README. `INSTALL.md` refers to "the workflow", which doesn't exist. The repo is public and Pages is enabled.

**Spot-check of ticked tasks:** every ticked implementation task (1–3, 5.1–5.19, 6, 7.1–7.5, 8.1/8.5/8.11/8.13/8.15, 9.1/9.2/9.6) has its module in `src/` and tests that pass. Nothing is ticked only on paper.

| Status in `tasks.md` | Tasks |
|---|---|
| `[-]` in progress, **test file exists and passes → tick** | 5.10, 5.13, 5.16, 7.6 |
| `[ ]` not started, **test file exists and passes → tick** | 8.3 (`tests/render/staticStructure.test.js`) |
| `[~]` queued, implementation | **11.1 CLI entry point**, **11.2 GitHub Actions build/deploy workflow** |
| `[~]` queued, docs | 11.5 Spanish volunteer guide, 11.6 setup checklist |
| `[~]` queued, tests | 8.2, 8.4 [sec], 8.6, 8.7, 8.8 [sec], 8.9 [sec], 8.10 [sec], 8.12, 8.14, 8.16 [sec], 9.3, 9.4, 9.5, 9.7, 11.3, 11.4 [sec] (smoke tests already cover the renderers in `tests/render/*.smoke.test.js`) |
| `[~]` checkpoints | 4, 10, 12 (just "run all tests") |

## Free & safe issues

| # | Issue | Sev. | Fix |
|---|---|---|---|
| 1 | The volunteer grid publishes volunteer photos **and names** (`Ana_y_Luis.jpg` becomes "Ana y Luis"). This conflicts with the project rule of no identifiable volunteers, and GDPR needs written consent | **High** | v1: turn off the grid (config flag, default off) and use dog-only photos. Turn it back on only with written consent records kept outside the repo |
| 2 | Videos are written byte-for-byte (`videoPipeline.js`), so phone MP4s keep their creation-location metadata (photos are cleaned; videos aren't) | **High** | Strip the metadata in CI with `ffmpeg -map_metadata -1 -c copy` (free, no re-encode), or leave videos out of v1 |
| 3 | Dog photos can show volunteers' or adopters' faces, and nothing can detect that | Med | Add a rule to the volunteer guide: only photos where people can't be identified. The owner reviews each folder before a build |
| 4 | The embedded Google Form iframe on `adopta.html` loads Google (third-party cookies, possible tracking) without consent | Med | v1: show only the "Quiero adoptar" link that opens the form in a new tab. Drop the iframe and `frame-src docs.google.com` |
| 5 | Real Drive and Sheet IDs are in the public specs (and task 11.5 wants them in public docs). They aren't credentials, but if any folder is shared as "anyone with the link", the photos are exposed | Low/Med | Keep the IDs only in GitHub Secrets; leave them out of new docs. The owner checks that the folders are shared only with the service account |
| 6 | GitHub Pages can't set HTTP headers: a meta CSP works, but there's no `frame-ancestors`, HSTS or `X-Content-Type-Options` | Low | Accept for v1 (the meta CSP is strict: `default-src 'none'`, self only). Later, Cloudflare Pages free with `_headers` if wanted |
| 7 | Instagram embeds would set Meta cookies | Low | Already off by default (`embedsEnabled: false`); keep them off. Plain links are fine |
| 8 | The IBAN and Bizum values in the repo are placeholders, validated at build time | Low | Commit only the **organisation's** public donation IBAN, never a volunteer's personal account or phone number. The owner confirms (open question) |
| 9 | No Dependabot and no CI test run on PRs | Low | Add `.github/dependabot.yml` and a `test.yml` (`npm ci && npm test`) |
| 10 | Size: videos up to 100 MiB each count against the 1 GB Pages limit and the 10-minute deploy limit | Low | Already guarded (900 MiB warning, 1 GB fail). Ask for short clips (under 20 MiB) |

Cost: €0 is achievable. GitHub Pages, Actions (public repo), the Google Sheets/Drive API with a service account, and ffmpeg in CI are all free, and nothing in the specs needs a paid service. No analytics or tracking code exists; keep it that way. The emails shown on the site are the shelter's own public addresses, which is fine.

## Why the specs burn tokens, and what to change

1. **Size × reloads.** requirements.md (62 KB) + design.md (134 KB) + tasks.md (79 KB) + tasks.meta.json (62 KB) come to about 85k tokens. `tasks.meta.json` records **289 task executions for 89 tasks** (about 3.2 runs per task, up to 5). If the specs are reloaded on each run, that is tens of millions of input tokens before any code is written.
2. **Each rule is written 4 to 6 times:** requirement → design component → "correctness property" (51 of them, 35 KB) → testing strategy (11 KB) → task text → test. For example, "Más compatible" appears 23 times, `noopener noreferrer` 29 times and the contact email 35 times across the specs.
3. **Change requests rippled through every document.** Leftovers such as "replacing 'Ellos te esperan'", "former Property 13 removed", the switch from "Fecha de llegada" to "Año de llegada" and Node 20 → 22 show that each change was rewritten in all three documents.
4. **Test-heavy plan.** About half the tasks are test tasks, marked "all required, none optional": 51 property tests at 100 runs each, plus WCAG-luminance checks on CSS. That is overkill for a static brochure site, and each test task costs a full agent run.
5. **Huge tasks.** Single tasks such as 7.1 and 8.1 are paragraphs of 2–3 KB, which repeat the design inline.
6. **Checkpoints** ("ensure all tests pass, ask the user") stop autonomy and rerun everything.

**From now on:**
- Add `SPEC-SUMMARY.md` (one page: pages, data sources, config keys, security rules, decisions) and `PROGRESS.md`. Agents read those two files plus the one task line, never the full specs. Freeze `requirements.md` and `design.md` as an archive.
- Don't write new property tests. For the remaining work, use **one** "rendered-site checks" test that builds a demo site and asserts the security invariants across all pages (CSP, escaping, `rel`, no secrets, links resolve). Drop the other queued test tasks or move them to "later".
- Run the full suite once per PR; between steps, run only the relevant test file.

## v1 scope

| Now (v1) | Later |
|---|---|
| All 6 pages and the dog pages, photos, filters, mailto buttons, Bizum/IBAN copy buttons, the FAQ, `content.json` drafts | Volunteer grid with names (needs consent), Instagram embeds |
| Adoption form as a **link** | Embedded form iframe |
| Videos, **only with metadata stripped** (otherwise later) | Merch and TikTok links until real URLs exist (hide placeholders) |
| CLI, build/deploy workflow, test CI, Dependabot | Cloudflare Pages headers, a custom domain |
| One rendered-site security test, the workflow hardening test (11.4) | Remaining per-page property tests (8.2, 8.6, 8.7, 8.9, 8.10, 8.12, 8.14, 9.3–9.5, 9.7) |
| Short Spanish guide and setup checklist (11.5/11.6, merged, without Drive IDs) | |

## Lean task order for the remaining work

Each step is one agent task, with one commit and one `PROGRESS.md` entry.

1. **Housekeeping:** tick 5.10, 5.13, 5.16, 7.6, 8.3 and checkpoint 4. Add `SPEC-SUMMARY.md` and `PROGRESS.md`.
2. **Demo data mode:** add fixtures (sample Sheet rows, 2 dogs, a few small images) and a fake Drive/Sheets adapter, so `npm run build:demo` produces `dist/` without Google credentials. This is what enables previews and tests.
3. **11.1 CLI entry point** `src/index.js`: wire the existing modules, write `dist/`, add `npm run build`, plus one end-to-end test with the demo adapters (the core of 11.3).
4. **Privacy fixes:** volunteer grid behind a flag (default off); adoption iframe replaced by a link; hide placeholder merch/TikTok links.
5. **Video metadata strip** with ffmpeg (`-map_metadata -1 -c copy`), with a test that the output has no location tag. If that fails twice, turn videos off for v1.
6. **Period fix**, as the owner decides (see the open questions).
7. **One rendered-site security test** (it replaces 8.4/8.8/8.6-links): CSP present and strict, no unescaped injection, external links carry `rel`, no secret values, internal links resolve.
8. **11.2 workflows:** `build.yml` (manual, `period` input, SHA-pinned actions, least privilege, deploy job using a `github-pages` environment with **required reviewer = owner**, so go-live waits for the owner's OK), `test.yml` on PRs, and `dependabot.yml`. Add the **11.4** hardening test.
9. **Preview deploy of the demo build** (a separate demo workflow or a `demo` input). Run a Lighthouse a11y check (target ≥95) and fix the findings.
10. **11.5 + 11.6 merged** into `docs/guia-voluntarios.md` (Spanish, no Drive IDs, including the "no identifiable people in photos" rule) and a short `README.md` (how to update content and how to redeploy).
11. **Owner hand-off:** the owner creates the service account and secrets, adds the Sheet columns, fills in the real content, then runs the first real build. Go-live needs the owner's OK.

## Open questions for the owner

1. **Period logic:** should a build for `202612` show only that month's dogs, or all dogs (using each dog's latest `YYYYMM_` folder)? Today every dog is listed, but only that month's dogs get photos. The recommended default is all dogs, using the latest folder.
2. **IBAN and Bizum:** is there an organisation account (not a personal one) that can be shown publicly? Please give the IBAN, beneficiary name and Bizum ONG code, or say to leave donations as text for now.
3. **Volunteer photos and names:** drop them for v1, or do you have written consent from each person?
4. **Videos:** include them in v1 (with metadata stripped), or photos only?
5. **Real content:** Instagram and TikTok URLs, foster form URL, merch links (or hide them), the logo, and review of the draft texts and the PPP-law FAQ by the shelter.
6. **Google setup:** can you create the Google Cloud service account and the 5 GitHub Secrets, and confirm that the Drive folders are not shared as "anyone with the link"?
7. **Domain:** is `lolivat.github.io/web_pppsensesostre` fine for v1, or do you want a custom domain later?
