# PROGRESS (handoff log)

Read this first, then `SPEC-SUMMARY.md`. Never load the full `.kiro/specs/` files. Plan: "Lean task order" in `docs/spec-review.md`.

## Status
- Current step: 3 (CLI) done.
- Next: step 4, privacy fixes.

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

## Decisions
- D1 (owner): period logic lists all dogs; each dog uses its latest `YYYYMM_<dog>` folder with period <= build period.
- D2 (owner): volunteer photo grid with names is off in v1 (config flag, default false).
- D3 (owner): videos included in v1 with metadata stripped (`ffmpeg -map_metadata -1 -c copy`).
- D4 (owner): v1 domain is `lolivat.github.io/web_pppsensesostre`.
- D5 (owner): Instagram URL is `https://www.instagram.com/ppp.sensesostre/`; IBAN, Bizum, TikTok, foster form, merch and logo stay placeholders, and links with placeholder values are hidden.
- D6: no new property-based tests; one rendered-site security test (step 7) replaces the queued test tasks, which are marked deferred in `tasks.md`.

- D7: the demo build defaults to period 202612; `PERIOD` overrides it. Output dir is `dist` (`OUT_DIR` overrides).
- D8: the build deletes and recreates `dist/` on each run so stale media never ship.

## Blockers
- None.
