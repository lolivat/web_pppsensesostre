// Local data mode (--local <dir> / LOCAL_DATA_DIR): Sheet rows from dogs.json or dogs.csv and photos
// from <dir>/pictures, <dir>/hero, <dir>/volunteers, without Google.
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runBuild } from '../../src/build.js';
import { DEMO_ROOT } from '../../src/data/demoAdapters.js';
import { createLocalAdapters, currentPeriod, parseCsv, readLocalSheet } from '../../src/data/localAdapters.js';
import { prepareBuild } from '../../src/index.js';

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, commas, CRLF and a BOM', () => {
    expect(parseCsv('\uFEFFNombre,Descripción\r\nPollito,"Le gusta ""jugar"", mucho"\r\n\r\n')).toEqual([
      ['Nombre', 'Descripción'],
      ['Pollito', 'Le gusta "jugar", mucho'],
    ]);
  });
});

describe('local build', () => {
  let dir;
  let outDir;
  beforeAll(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'ppp-local-'));
    outDir = path.join(dir, 'dist');
    await mkdir(path.join(dir, 'data', 'pictures'), { recursive: true });
    await cp(path.join(DEMO_ROOT, 'drive', 'pictures', '202611_luna'), path.join(dir, 'data', 'pictures', '202611_luna'), { recursive: true });
    await cp(path.join(DEMO_ROOT, 'drive', 'hero'), path.join(dir, 'data', 'hero'), { recursive: true });
    const dogs = [
      { Nombre: 'Luna', Sexo: 'hembra', Tamaño: 'Mediano', Raza: 'Cruce', 'Año de llegada': '2024', Descripción: 'Tranquila.' },
    ];
    await writeFile(path.join(dir, 'data', 'dogs.json'), JSON.stringify(dogs));
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('reads dogs.json objects as a header row plus rows', async () => {
    const rows = await readLocalSheet(path.join(dir, 'data'));
    expect(rows[0]).toEqual(['Nombre', 'Sexo', 'Tamaño', 'Raza', 'Año de llegada', 'Descripción']);
    expect(rows[1][0]).toBe('Luna');
  });

  it('builds the site from the folder; missing volunteers folder is just empty', async () => {
    const local = createLocalAdapters(path.join(dir, 'data'));
    const result = await runBuild({ ...local, period: '202612', outDir, log: () => {} });
    expect(result.files).toContain('dogs/luna.html');
    const html = await readFile(path.join(outDir, 'dogs/luna.html'), 'utf8');
    expect(html).toContain('images/luna-1-');
    expect((await readdir(path.join(outDir, 'images'))).some((f) => f.startsWith('hero-'))).toBe(true);
  });

  it('is selected by --local <dir> or LOCAL_DATA_DIR, with the current month as default period', () => {
    const data = path.join(dir, 'data');
    const a = prepareBuild({ argv: ['--local', data], env: {} });
    expect(a).toMatchObject({ local: true, period: currentPeriod(), secrets: [] });
    expect(prepareBuild({ argv: [], env: { LOCAL_DATA_DIR: data, PERIOD: '202611' } }).period).toBe('202611');
    expect(() => prepareBuild({ argv: ['--local'], env: {} })).toThrow(/--local/);
  });
});
