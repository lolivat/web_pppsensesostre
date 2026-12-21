// End-to-end build with the demo adapters (core of task 11.3) plus CLI error paths.
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runBuild } from '../src/build.js';
import { createDemoDriveClient, createDemoSheetsClient, DEMO_IDS } from '../src/data/demoAdapters.js';
import { main } from '../src/index.js';

const BUILD_DATE = new Date(Date.UTC(2026, 11, 15));

function demoParams(outDir, extra = {}) {
  return {
    period: '202612',
    ids: DEMO_IDS,
    sheetsClient: createDemoSheetsClient(),
    driveClient: createDemoDriveClient(),
    outDir,
    buildDate: BUILD_DATE,
    log: () => {},
    ...extra,
  };
}

describe('runBuild with demo adapters', () => {
  let outDir;
  let result;
  const logged = [];

  beforeAll(async () => {
    outDir = await mkdtemp(path.join(os.tmpdir(), 'ppp-build-'));
    result = await runBuild(demoParams(outDir, { log: (line) => logged.push(line) }));
  }, 60_000);

  afterAll(async () => {
    await rm(outDir, { recursive: true, force: true });
  });

  it('writes every page and one page per dog', async () => {
    for (const file of ['index.html', 'manada.html', 'perros.html', 'adopta.html', 'ayuda.html', 'faq.html', 'dogs/roibos.html', 'dogs/luna.html', 'styles.css', 'app.js']) {
      await expect(stat(path.join(outDir, file))).resolves.toBeTruthy();
    }
  });

  it('logs the summary with the draft count and warns about the badly named folder', () => {
    expect(result.summary).toMatch(/Dogs published: 2\..*Textos en borrador: \d+\./);
    expect(logged.some((line) => line.includes('fotos_old'))).toBe(true);
  });

  it('uses each dog\'s latest folder up to the period (Luna: 202611, not 202610)', async () => {
    const html = await readFile(path.join(outDir, 'dogs/luna.html'), 'utf8');
    expect(html).toContain('images/luna-1-');
    expect(html).not.toContain('placeholder-dog.svg');
    expect(result.summary).toMatch(/Photos downloaded: 7\./); // 5 dog + hero photos, 2 volunteer photos (grid on)
  });

  it('publishes the volunteer photos (grid on) with no caption from file names like IMG_0815', async () => {
    const { readdir } = await import('node:fs/promises');
    const images = await readdir(path.join(outDir, 'images'));
    expect(images.some((name) => name.startsWith('voluntario'))).toBe(true);
    const manada = await readFile(path.join(outDir, 'manada.html'), 'utf8');
    expect(manada).toContain('voluntario-1');
    expect(manada).not.toContain('IMG');
    expect(manada).not.toContain('<figcaption>');
  });

  it('publishes the demo video without its location and title metadata', async () => {
    const video = await readFile(path.join(outDir, 'videos/roibos-1.mp4'));
    expect(video.length).toBeGreaterThan(0);
    expect(video.includes('demo-secret-title')).toBe(false);
    expect(video.includes('+41.3851')).toBe(false);
  });

  it('renders the dog data from the Sheet', async () => {
    const html = await readFile(path.join(outDir, 'dogs/roibos.html'), 'utf8');
    expect(html).toContain('Roïbos');
    expect(html).toContain('images/roibos-1-');
  });

  it('fails on an invalid period before reading anything', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ppp-build-'));
    await expect(runBuild(demoParams(dir, { period: '202613' }))).rejects.toThrow(/202613/);
    await rm(dir, { recursive: true, force: true });
  });
});

describe('CLI main', () => {
  it('exits 1 and names the missing secrets without a demo flag', async () => {
    const errors = [];
    const code = await main({ argv: [], env: { PERIOD: '202612' }, log: () => {}, logError: (l) => errors.push(l) });
    expect(code).toBe(1);
    expect(errors.join('\n')).toMatch(/GOOGLE_HERO_FOLDER_ID.*GOOGLE_VOLUNTEERS_FOLDER_ID/);
  });

  it('never prints the service account key when it is invalid', async () => {
    const errors = [];
    const env = {
      PERIOD: '202612',
      GOOGLE_SERVICE_ACCOUNT_KEY: 'not-json-super-secret-value',
      GOOGLE_SHEET_ID: 'a',
      GOOGLE_PICTURES_FOLDER_ID: 'b',
      GOOGLE_HERO_FOLDER_ID: 'c',
      GOOGLE_VOLUNTEERS_FOLDER_ID: 'd',
    };
    const code = await main({ argv: [], env, log: () => {}, logError: (l) => errors.push(l) });
    expect(code).toBe(1);
    expect(errors.join('\n')).not.toContain('super-secret');
  });
});
