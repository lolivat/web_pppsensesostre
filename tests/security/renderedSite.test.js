// Rendered-site security checks (lean plan step 7). Builds the demo site once, with hostile Sheet
// values, and asserts the security invariants on every generated page. Replaces the queued per-page
// property tests (8.4, 8.6 links, 8.8; see tasks.md).
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runBuild } from '../../src/build.js';
import { createDemoDriveClient, createDemoSheetsClient, DEMO_IDS, DEMO_ROOT } from '../../src/data/demoAdapters.js';

const HOSTILE = '<script>alert(1)</script>"><img src=x onerror=alert(2)>';
const FAKE_SECRET = 'FAKE-SECRET-VALUE-1234567890';

async function listFiles(dir, prefix = '') {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...(await listFiles(path.join(dir, entry.name), rel)));
    else out.push(rel);
  }
  return out;
}

const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) ?? [];
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1];

describe('rendered demo site: security invariants', () => {
  let root;
  let outDir;
  let files;
  let pages;
  const logged = [];

  beforeAll(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'ppp-sec-'));
    outDir = path.join(root, 'dist');
    const sheet = JSON.parse(await readFile(path.join(DEMO_ROOT, 'sheet.json'), 'utf8'));
    // A third dog whose every free-text cell is hostile.
    sheet.values.push([`Rex${HOSTILE}`, 'macho', '2', HOSTILE, HOSTILE, '2020', HOSTILE, '']);
    const sheetPath = path.join(root, 'sheet.json');
    await writeFile(sheetPath, JSON.stringify(sheet));
    await runBuild({
      period: '202612',
      ids: DEMO_IDS,
      sheetsClient: createDemoSheetsClient({ sheetPath }),
      driveClient: createDemoDriveClient(),
      outDir,
      buildDate: new Date(Date.UTC(2026, 11, 15)),
      secrets: [FAKE_SECRET],
      log: (line) => logged.push(line),
    });
    files = await listFiles(outDir);
    pages = await Promise.all(
      files.filter((f) => f.endsWith('.html')).map(async (f) => [f, await readFile(path.join(outDir, f), 'utf8')]),
    );
  }, 60_000);

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('builds all pages, including the hostile dog', () => {
    const names = pages.map(([f]) => f);
    for (const f of ['index.html', 'manada.html', 'perros.html', 'adopta.html', 'ayuda.html', 'faq.html']) expect(names).toContain(f);
    expect(names.filter((f) => f.startsWith('dogs/'))).toHaveLength(3);
  });

  it('every page has the strict meta CSP and no iframe', () => {
    for (const [name, html] of pages) {
      const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1];
      expect(csp, name).toBeDefined();
      expect(csp, name).toContain("default-src 'none'");
      expect(csp, name).toContain("script-src 'self'");
      expect(csp, name).toContain("frame-src 'none'");
      expect(csp, name).not.toMatch(/unsafe-inline|unsafe-eval|\*|http:/);
      expect(html, name).not.toMatch(/<iframe/i);
    }
  });

  it('has no inline scripts, inline styles or event handlers', () => {
    for (const [name, html] of pages) {
      for (const tag of tags(html, 'script')) expect(attr(tag, 'src'), `${name}: ${tag}`).toBeDefined();
      expect(html, name).not.toMatch(/<style\b/i);
      expect(html, name).not.toMatch(/\sstyle="/i);
      // Attribute names only: quoted values (which may hold escaped hostile text) are removed first.
      for (const tag of html.match(/<[a-z][^>]*>/gi) ?? []) {
        expect(tag.replace(/"[^"]*"/g, '""'), `${name}: ${tag}`).not.toMatch(/\son[a-z]+=/i);
      }
    }
  });

  it('escapes Sheet values: the hostile markup never appears raw', () => {
    for (const [name, html] of pages) {
      expect(html, name).not.toContain('<script>alert');
      expect(html, name).not.toContain('<img src=x');
    }
    const all = pages.map(([, html]) => html).join('\n');
    expect(all).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('external links are https, open in a new tab with rel="noopener noreferrer"', () => {
    for (const [name, html] of pages) {
      for (const tag of tags(html, 'a')) {
        const href = attr(tag, 'href') ?? '';
        if (/^[a-z][a-z0-9+.-]*:/i.test(href) && !href.startsWith('mailto:')) {
          expect(href, `${name}: ${tag}`).toMatch(/^https:\/\//);
          expect(tag, name).toContain('target="_blank"');
          expect(tag, name).toContain('rel="noopener noreferrer"');
        }
      }
    }
  });

  it('every internal link, image, video, script and stylesheet resolves to a generated file', () => {
    for (const [name, html] of pages) {
      const refs = [
        ...tags(html, 'a').map((t) => attr(t, 'href')),
        ...tags(html, 'img').map((t) => attr(t, 'src')),
        ...tags(html, 'source').map((t) => attr(t, 'src')),
        ...tags(html, 'video').map((t) => attr(t, 'poster')),
        ...tags(html, 'script').map((t) => attr(t, 'src')),
        ...tags(html, 'link').map((t) => attr(t, 'href')),
        ...tags(html, 'img').flatMap((t) => (attr(t, 'srcset') ?? '').split(',').map((s) => s.trim().split(/\s+/)[0])),
      ].filter((ref) => ref && !/^[a-z][a-z0-9+.-]*:/i.test(ref) && !ref.startsWith('#'));
      for (const ref of refs) {
        const target = path.posix.normalize(path.posix.join(path.posix.dirname(name), ref.split('#')[0]));
        expect(target.startsWith('..'), `${name}: ${ref}`).toBe(false);
        expect(existsSync(path.join(outDir, target)), `${name}: ${ref}`).toBe(true);
      }
    }
  });

  it('contains no credentials, secret names or placeholder links', () => {
    for (const [name, html] of pages) {
      expect(html, name).not.toMatch(/private_key|BEGIN [A-Z ]*PRIVATE KEY|client_email|GOOGLE_[A-Z_]+_ID|GOOGLE_SERVICE_ACCOUNT_KEY/);
      expect(html, name).not.toContain(FAKE_SECRET);
      expect(html, name).not.toContain('PLACEHOLDER');
    }
    expect(logged.join('\n')).not.toContain(FAKE_SECRET);
  });

  it('publishes volunteer photos (grid on, written consent) without captions from camera file names', () => {
    expect(files.some((f) => f.includes('voluntario'))).toBe(true);
    const manada = Object.fromEntries(pages)['manada.html'];
    expect(manada).toContain('class="volunteer-grid"');
    expect(manada).not.toMatch(/IMG|<figcaption>/);
    expect(manada).toContain('alt="Voluntaria o voluntario de PPP Sense Sostre"');
  });

  it('renders the Ayúdanos accordion collapsed and the three merch boxes', () => {
    const ayuda = Object.fromEntries(pages)['ayuda.html'];
    expect(ayuda.match(/<details class="faq-item help-item /g)?.length).toBeGreaterThanOrEqual(4);
    expect(ayuda).not.toMatch(/<details[^>]* open/);
    expect(ayuda.match(/<li class="merch-card"><img [^>]*alt="[^"]+"/g)).toHaveLength(3);
  });
});
