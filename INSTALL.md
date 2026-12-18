# Software and packages to install

Checked on this machine (Windows): `node`, `npm` and `git` are not installed or not on PATH, and there is no `.git` folder or `package-lock.json` yet. `winget` is available, so the commands below use it.

## 1. Local software (your computer)

| Software | Version | Why | Install (PowerShell) |
|---|---|---|---|
| Node.js LTS (includes npm) | 22.x, at least 22.12.0 | Runs the site generator and the tests. `package.json` declares `engines.node >=22.12.0`; the pinned dependencies require it | `winget install OpenJS.NodeJS.22` (currently 22.23.5). Do not use `OpenJS.NodeJS.LTS`: it now installs Node 26, not the version the project and CI target |
| Git | latest | Version control, `package-lock.json` must be committed, push to GitHub | `winget install Git.Git` |
| GitHub CLI (optional) | latest | Create the repo, set secrets, trigger the workflow from the terminal | `winget install GitHub.cli` |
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
npm install    # first time: creates package-lock.json (commit it)
npm test       # should pass the existing tests/errors.test.js
```

Later (and in CI) use `npm ci`, which installs exactly what `package-lock.json` says.

## 3. Online accounts and services (no local install)

| Service | What you need |
|---|---|
| GitHub | A repository for this project, GitHub Pages enabled (source: GitHub Actions). The workflow uses Node 22 via `actions/setup-node` |
| Google Cloud | A project with the Google Sheets API and Google Drive API enabled, and a service account with a JSON key |
| Google Drive | Share the root Drive folder (and the hero folder if it is outside the root) with the service account email as Viewer |
| GitHub Secrets | `GOOGLE_SERVICE_ACCOUNT_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_PICTURES_FOLDER_ID`, `GOOGLE_HERO_FOLDER_ID`, `GOOGLE_VOLUNTEERS_FOLDER_ID` (never commit these) |

## Not needed

- No Python, no C/C++ build tools: `sharp` uses prebuilt binaries.
- No HEIC or video converters: HEIC and MOV files are skipped with a warning by design; export them as JPEG / MP4 or set the iPhone camera to "Más compatible".
- No web server or database: the output is a static site in `dist/`.
