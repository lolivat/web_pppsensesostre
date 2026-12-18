// Unit tests for the Hero_Folder and Volunteers_Folder photo pipeline (task 5.19).
// Requirements 19.6, 20.15, 20.16, 20.21, 23.2, 23.3, 23.6, 24.2, 24.3, 24.7.

import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { FOLDER_MIME_TYPE } from '../../src/domain/media.js';
import { processSitePhotos, selectImagesOnly } from '../../src/images/sitePhotos.js';
import { formatWarning, HEIC_HINT, imagesOnlyHint, MOV_HINT } from '../../src/report/warnings.js';

const dirs = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function tempOutDir() {
  const dir = await mkdtemp(path.join(tmpdir(), 'site-photos-'));
  dirs.push(dir);
  return dir;
}

function solid(width, height) {
  return sharp({ create: { width, height, channels: 3, background: { r: 30, g: 120, b: 200 } } });
}

/** Mocked Drive client: serves one listing and records every download. */
function mockDrive(listing, contents) {
  const downloads = [];
  return {
    downloads,
    async listFiles() {
      return listing;
    },
    async downloadFile(id) {
      downloads.push(id);
      if (!Object.hasOwn(contents, id)) throw new Error(`unexpected download ${id}`);
      return contents[id];
    },
  };
}

async function mixedFolder() {
  const contents = {
    jpg: await solid(900, 600).jpeg().toBuffer(),
    png: await solid(300, 200).png().toBuffer(),
    webp: await solid(500, 250).webp().toBuffer(),
    corrupt: Buffer.from('this is not a jpeg'),
  };
  const listing = [
    { id: 'jpg', name: 'Ana_y_Luis.jpg', mimeType: 'image/jpeg' },
    { id: 'png', name: 'Bea.png', mimeType: 'image/png' },
    { id: 'webp', name: '_sin_nombre.webp', mimeType: 'image/webp' },
    { id: 'mp4', name: 'clip.mp4', mimeType: 'video/mp4', size: 1000 },
    { id: 'heic', name: 'iphone.heic', mimeType: 'image/heic' },
    { id: 'mov', name: 'iphone.mov', mimeType: 'video/quicktime' },
    { id: 'pdf', name: 'doc.pdf', mimeType: 'application/pdf' },
    { id: 'sub', name: 'subcarpeta', mimeType: FOLDER_MIME_TYPE },
    { id: 'corrupt', name: 'roto.jpg', mimeType: 'image/jpeg' },
  ];
  return { contents, listing };
}

describe('selectImagesOnly', () => {
  it('keeps only images and gives one warning per ignored entry with its reason', async () => {
    const { listing } = await mixedFolder();
    const { images, warnings } = selectImagesOnly('hero', listing);
    expect(images.map((f) => f.id)).toEqual(['jpg', 'png', 'webp', 'corrupt']);
    expect(warnings).toEqual([
      { type: 'skipped-file', folderLabel: 'hero', fileName: 'clip.mp4', reason: 'images-only' },
      { type: 'skipped-file', folderLabel: 'hero', fileName: 'iphone.heic', reason: 'heic-unsupported' },
      { type: 'skipped-file', folderLabel: 'hero', fileName: 'iphone.mov', reason: 'mov-unsupported' },
      { type: 'skipped-file', folderLabel: 'hero', fileName: 'doc.pdf', reason: 'extension-not-allowed' },
      { type: 'nested-folder', dogName: 'hero', folderLabel: 'hero', folderName: 'subcarpeta' },
    ]);
  });

  it('returns nothing for a non-array listing', () => {
    expect(selectImagesOnly('voluntarios', undefined)).toEqual({ images: [], warnings: [] });
  });
});

describe('warning messages for the site folders', () => {
  it('give actionable hints for mp4, heic and mov skips', () => {
    const mp4 = formatWarning({ type: 'skipped-file', folderLabel: 'voluntarios', fileName: 'clip.mp4', reason: 'images-only' });
    expect(mp4).toContain('voluntarios');
    expect(mp4).toContain('clip.mp4');
    expect(mp4).toContain(imagesOnlyHint('voluntarios'));
    expect(formatWarning({ type: 'skipped-file', folderLabel: 'hero', fileName: 'a.heic', reason: 'heic-unsupported' })).toContain(HEIC_HINT);
    expect(formatWarning({ type: 'skipped-file', folderLabel: 'hero', fileName: 'a.mov', reason: 'mov-unsupported' })).toContain(MOV_HINT);
  });

  it('name the empty folders', () => {
    expect(formatWarning({ type: 'hero-empty' })).toContain('"hero"');
    expect(formatWarning({ type: 'volunteers-empty' })).toContain('"voluntarios"');
  });
});

describe('processSitePhotos', () => {
  it('publishes only the valid hero images as hero-{n}-{w}.jpg and never downloads skipped files', async () => {
    const outDir = await tempOutDir();
    const { contents, listing } = await mixedFolder();
    const drive = mockDrive(listing, contents);

    const { photos, warnings } = await processSitePhotos({ folderId: 'hero-id', prefix: 'hero', driveClient: drive, outDir });

    // Sorted by normalized name: _sin_nombre.webp, ana_y_luis.jpg, bea.png, roto.jpg.
    expect(drive.downloads).toEqual(['webp', 'jpg', 'png', 'corrupt']);
    expect(photos.map((p) => p.path)).toEqual(['images/hero-1-500.jpg', 'images/hero-2-900.jpg', 'images/hero-3-300.jpg']);
    expect(photos[1]).toMatchObject({ width: 900, height: 600, caption: '' });
    expect(photos[1].variants).toEqual([
      { width: 400, path: 'images/hero-2-400.jpg' },
      { width: 800, path: 'images/hero-2-800.jpg' },
      { width: 900, path: 'images/hero-2-900.jpg' },
    ]);
    expect(photos.every((p) => p.caption === '')).toBe(true);

    const written = (await readdir(path.join(outDir, 'images'))).sort();
    expect(written).toEqual([
      'hero-1-400.jpg',
      'hero-1-500.jpg',
      'hero-2-400.jpg',
      'hero-2-800.jpg',
      'hero-2-900.jpg',
      'hero-3-300.jpg',
    ]);
    for (const file of written) {
      expect((await sharp(path.join(outDir, 'images', file)).metadata()).format).toBe('jpeg');
    }

    expect(warnings).toContainEqual({ type: 'corrupt-image', folderLabel: 'hero', fileName: 'roto.jpg' });
    expect(warnings).toContainEqual({ type: 'skipped-file', folderLabel: 'hero', fileName: 'clip.mp4', reason: 'images-only' });
    expect(warnings.filter((w) => w.type === 'skipped-file')).toHaveLength(4);
    expect(warnings.some((w) => w.type === 'nested-folder')).toBe(true);
    expect(warnings.some((w) => w.type === 'hero-empty')).toBe(false);
  });

  it('names volunteer photos voluntario-{n}-{w}.jpg with captions from the file names', async () => {
    const outDir = await tempOutDir();
    const { contents, listing } = await mixedFolder();
    const drive = mockDrive(listing, contents);

    const { photos, warnings } = await processSitePhotos({ folderId: 'vol-id', prefix: 'voluntario', driveClient: drive, outDir });

    expect(photos.map((p) => [p.path, p.caption])).toEqual([
      ['images/voluntario-1-500.jpg', ''],
      ['images/voluntario-2-900.jpg', 'Ana y Luis'],
      ['images/voluntario-3-300.jpg', 'Bea'],
    ]);
    expect(drive.downloads).not.toContain('mp4');
    expect(warnings).toContainEqual({ type: 'skipped-file', folderLabel: 'voluntarios', fileName: 'clip.mp4', reason: 'images-only' });
    expect(warnings).toContainEqual({ type: 'corrupt-image', folderLabel: 'voluntarios', fileName: 'roto.jpg' });
  });

  it('never uses hostile Drive names in output paths', async () => {
    const outDir = await tempOutDir();
    const img = await solid(40, 30).png().toBuffer();
    const listing = [
      { id: 'a', name: '../../../evil.png', mimeType: 'image/png' },
      { id: 'b', name: '..\\..\\win.png', mimeType: 'image/png' },
      { id: 'c', name: '/etc/passwd.jpg', mimeType: 'image/jpeg' },
      { id: 'd', name: '..', mimeType: 'image/png' },
    ];
    const drive = mockDrive(listing, { a: img, b: img, c: await solid(40, 30).jpeg().toBuffer(), d: img });

    const { photos } = await processSitePhotos({ folderId: 'x', prefix: 'voluntario', driveClient: drive, outDir });

    // '..' has no extension, so it is skipped before any download.
    expect(drive.downloads).not.toContain('d');
    expect(photos).toHaveLength(3);
    for (const p of photos) {
      for (const rel of [p.path, ...p.variants.map((v) => v.path)]) {
        expect(rel).toMatch(/^images\/voluntario-\d+-\d+\.jpg$/);
        expect(rel).not.toMatch(/evil|win|passwd|\.\./);
        const abs = path.resolve(outDir, rel);
        expect(abs.startsWith(path.resolve(outDir) + path.sep)).toBe(true);
      }
    }
    const top = await readdir(outDir);
    expect(top).toEqual(['images']);
  });

  it('reports hero-empty when the Hero_Folder has no accepted photo', async () => {
    const outDir = await tempOutDir();
    const drive = mockDrive(
      [
        { id: 'v', name: 'clip.mp4', mimeType: 'video/mp4', size: 10 },
        { id: 'bad', name: 'roto.jpg', mimeType: 'image/jpeg' },
      ],
      { bad: Buffer.from('nope') },
    );
    const { photos, warnings } = await processSitePhotos({ folderId: 'h', prefix: 'hero', driveClient: drive, outDir });
    expect(photos).toEqual([]);
    expect(drive.downloads).toEqual(['bad']);
    expect(warnings.at(-1)).toEqual({ type: 'hero-empty' });
  });

  it('reports volunteers-empty for an empty Volunteers_Folder', async () => {
    const outDir = await tempOutDir();
    const drive = mockDrive([], {});
    const { photos, warnings } = await processSitePhotos({ folderId: 'v', prefix: 'voluntario', driveClient: drive, outDir });
    expect(photos).toEqual([]);
    expect(warnings).toEqual([{ type: 'volunteers-empty' }]);
    expect(drive.downloads).toEqual([]);
  });

  it('rejects an unknown prefix', async () => {
    const drive = mockDrive([], {});
    await expect(processSitePhotos({ folderId: 'v', prefix: '../x', driveClient: drive, outDir: 'unused' })).rejects.toThrow(/prefix/);
  });
});
