// Workflow hardening and repository hygiene (task 11.4) plus the workflow shape checks of task 11.3.
// Line-based checks on purpose: no YAML dependency is added for them.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const BUILD = read('.github/workflows/build.yml');
const TEST = read('.github/workflows/test.yml');
const WORKFLOWS = { 'build.yml': BUILD, 'test.yml': TEST };
const SECRETS = [
  'GOOGLE_SERVICE_ACCOUNT_KEY',
  'GOOGLE_SHEET_ID',
  'GOOGLE_PICTURES_FOLDER_ID',
  'GOOGLE_HERO_FOLDER_ID',
  'GOOGLE_VOLUNTEERS_FOLDER_ID',
];

/** Text of one job (from `  <name>:` to the next job or the end). */
function job(yaml, name) {
  const start = yaml.indexOf(`\n  ${name}:\n`);
  expect(start, `job ${name}`).toBeGreaterThan(-1);
  const rest = yaml.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[a-z][\w-]*:\n/);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

describe('workflows', () => {
  it('pin every action to a full 40-character commit SHA', () => {
    for (const [name, yaml] of Object.entries(WORKFLOWS)) {
      const uses = yaml.match(/uses:\s*\S+/g) ?? [];
      expect(uses.length, name).toBeGreaterThan(0);
      for (const use of uses) expect(use, name).toMatch(/^uses:\s*[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
    }
  });

  it('default to read-only permissions at the top level', () => {
    for (const [name, yaml] of Object.entries(WORKFLOWS)) {
      expect(yaml, name).toMatch(/^permissions:\n {2}contents: read\n/m);
      expect(yaml, name).not.toMatch(/write-all|contents: write/);
    }
  });

  it('never interpolate expressions inside run scripts', () => {
    for (const [name, yaml] of Object.entries(WORKFLOWS)) {
      for (const line of yaml.split('\n').filter((l) => /^\s*(- )?run:/.test(l))) {
        expect(line, name).not.toContain('${{');
        expect(line.trim(), name).not.toMatch(/run:\s*[|>]/); // single-line runs only, so this check covers them
      }
    }
  });

  it('use Node 22 and npm ci', () => {
    for (const [name, yaml] of Object.entries(WORKFLOWS)) {
      expect(yaml, name).toContain('node-version: "22"');
      expect(yaml, name).toMatch(/run: npm ci$/m);
      expect(yaml, name).toContain('persist-credentials: false');
    }
  });

  it('build.yml: manual trigger with a required period input and a demo flag', () => {
    expect(BUILD).toMatch(/on:\n {2}workflow_dispatch:\n {4}inputs:\n {6}period:\n(?: {8}.+\n)*? {8}required: true/);
    expect(BUILD).toContain('description: "YYYYMM, e.g. 202612"');
    expect(BUILD).toMatch(/ {6}demo:\n(?: {8}.+\n)*? {8}type: boolean/);
    expect(BUILD).not.toMatch(/^\s+(push|pull_request|schedule):/m);
    expect(BUILD).toContain('PERIOD: ${{ inputs.period }}');
  });

  it('build.yml: secrets come only from secrets.* in the build job', () => {
    const build = job(BUILD, 'build');
    for (const secret of SECRETS) expect(build).toContain(`${secret}: \${{ secrets.${secret} }}`);
    expect(job(BUILD, 'deploy')).not.toContain('secrets.');
  });

  it('build.yml: the build job reads only; deploy needs build, has only pages/id-token write and the github-pages environment', () => {
    const build = job(BUILD, 'build');
    expect(build).toMatch(/permissions:\n {6}contents: read\n/);
    expect(build).not.toMatch(/: write/);
    const deploy = job(BUILD, 'deploy');
    expect(deploy).toContain('needs: build');
    const perms = deploy.match(/permissions:\n((?: {6}.+\n)+)/)[1].trim().split('\n').map((l) => l.trim()).sort();
    expect(perms).toEqual(['id-token: write', 'pages: write']);
    expect(deploy).toMatch(/environment:\n {6}name: github-pages/);
    expect(deploy).toMatch(/uses: actions\/deploy-pages@/);
  });

  it('test.yml runs npm test on pull requests and pushes to main', () => {
    expect(TEST).toMatch(/on:\n {2}pull_request:\n {2}push:\n {4}branches: \[main\]/);
    expect(TEST).toMatch(/run: npm test$/m);
  });

  it('dependabot watches npm and github-actions', () => {
    const dependabot = read('.github/dependabot.yml');
    expect(dependabot).toContain('package-ecosystem: npm');
    expect(dependabot).toContain('package-ecosystem: github-actions');
  });
});

describe('repository hygiene', () => {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);

  it('tracks no credential files or key material', () => {
    // Real key material: a PEM header followed by base64 lines, or a service-account JSON.
    const keyBody = /-----BEGIN [A-Z ]*PRIVATE KEY-----\s*(\\n)?[A-Za-z0-9+/]{40,}/;
    const serviceAccount = /"type"\s*:\s*"service_account"/;
    for (const file of tracked) {
      expect(file).not.toMatch(/(^|\/)\.env($|\.)|\.pem$|\.p12$|service-account.*\.json$|credentials.*\.json$/);
      const full = path.join(ROOT, file);
      if (!existsSync(full) || /\.(jpe?g|png|webp|mp4|webm|svg)$/i.test(file)) continue;
      const text = readFileSync(full, 'utf8');
      expect(keyBody.test(text), file).toBe(false);
      expect(serviceAccount.test(text), file).toBe(false);
    }
  });

  it('ignores secret files in .gitignore', () => {
    const gitignore = read('.gitignore');
    for (const pattern of ['.env', '*.pem', '*service-account*.json', '*credentials*.json', 'dist/', 'node_modules/']) {
      expect(gitignore).toContain(pattern);
    }
  });

  it('pins exact dependency versions, Node >= 22.12 and has a lockfile', () => {
    const pkg = JSON.parse(read('package.json'));
    for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
    expect(pkg.engines.node).toBe('>=22.12.0');
    expect(existsSync(path.join(ROOT, 'package-lock.json'))).toBe(true);
  });

  it('requests only read-only Google scopes', () => {
    const scopes = tracked
      .filter((f) => f.startsWith('src/') && f.endsWith('.js'))
      .flatMap((f) => read(f).match(/https:\/\/www\.googleapis\.com\/auth\/[\w.]+/g) ?? []);
    expect(scopes.length).toBeGreaterThan(0);
    for (const scope of scopes) expect(scope).toMatch(/\.readonly$/);
  });
});
