# Software and packages to install

Only needed to run the build or the tests on your own computer. The real build runs on GitHub Actions (see `README.md`), which installs everything by itself. The commands below use `winget` (Windows).

## 1. Local software (your computer)

| Software | Version | Why | Install (PowerShell) |
|---|---|---|---|
| Node.js LTS (includes npm) | 22.x, at least 22.12.0 | Runs the site generator and the tests. `package.json` declares `engines.node >=22.12.0`; the pinned dependencies require it | `winget install OpenJS.NodeJS.22` (currently 22.23.5). Do not use `OpenJS.NodeJS.LTS`: it now installs Node 26, not the version the project and CI target |
| Git | latest | Version control, `package-lock.json` must be committed, push to GitHub | `winget install Git.Git` |
| GitHub CLI (optional) | latest | Set secrets, trigger the workflow from the terminal | `winget install GitHub.cli` |
| ffmpeg (optional) | any recent | Removes metadata (date, GPS location) from dog videos and converts iPhone .mov to mp4 (needs libx264, included in the usual builds) during the build, and runs the video tests. Without it, videos are skipped with a warning | `winget install Gyan.FFmpeg` |
| A modern browser | any | Open the `design-options/*.html` mockups and the generated site | already available |

After installing, close and reopen the terminal (and Kiro) so PATH updates, then check:

```powershell
node --version   # v22.12.0 or higher, still 22.x
npm --version
git --version
```

## 2. npm packages (installed by npm, pinned exact versions)

Already declared in `package.json` (`.npmrc` has `save-exact=true`):

| Package | Version | Type | Purpose |
|---|---|---|---|
| googleapis | 191.0.0 | dependency | Read the Google Sheet and Google Drive (read-only) |
| sharp | 0.35.6 | dependency | Resize and re-encode photos (ships prebuilt Windows/Linux binaries, no compiler needed) |
| vitest | 5.1.2 | devDependency | Test runner (`npm test` = `vitest --run`) |
| fast-check | 4.11.0 | devDependency | Property-based tests |

Install them once Node is available, from the project folder:

```powershell
npm ci              # installs exactly what package-lock.json says
npm test            # runs the whole test suite
npm run build:demo  # builds dist/ from the fictional data in demo/ (no Google access needed)
```

## 3. Online accounts and services (no local install)

| Service | What you need |
|---|---|
| GitHub | This repository, GitHub Pages enabled (source: GitHub Actions). The workflows `.github/workflows/build.yml` and `test.yml` use Node 22 via `actions/setup-node` |
| Google Cloud | A project with the Google Sheets API and Google Drive API enabled, and a service account with a JSON key |
| Google Drive | Share the Sheet and the Drive folders with the service account email as Viewer (never "anyone with the link") |
| GitHub Secrets | `GOOGLE_SERVICE_ACCOUNT_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_PICTURES_FOLDER_ID`, `GOOGLE_HERO_FOLDER_ID`, `GOOGLE_VOLUNTEERS_FOLDER_ID` (never commit these) |

## Not needed

- No Python, no C/C++ build tools: `sharp` uses prebuilt binaries.
- No HEIC converter: HEIC files are skipped with a warning by design; export them as JPEG or set the iPhone camera to "Más compatible". MOV videos are converted to MP4 with ffmpeg.
- No web server or database: the output is a static site in `dist/`.

See `README.md` for the full setup checklist and `docs/guia-voluntarios.md` for the day-to-day guide.
