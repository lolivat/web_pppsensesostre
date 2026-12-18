// Property 37 and Property 40 extensions for the Hero_Folder and Volunteers_Folder pipeline (task 5.19).
// The task 5.13 and 3.14 test files are left unchanged; this file adds `selectImagesOnly` and the
// `hero` / `voluntario` output paths to their generators.

import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import fc from 'fast-check';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { classifyMedia, FOLDER_MIME_TYPE } from '../../src/domain/media.js';
import { processSitePhotos, selectImagesOnly } from '../../src/images/sitePhotos.js';

const ALLOWED = [
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
  ['mp4', 'video/mp4'],
  ['webm', 'video/webm'],
];
const MIME_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'image/heic', 'image/heif',
  'video/quicktime', 'application/pdf', 'image/svg+xml', 'text/html', 'application/zip', FOLDER_MIME_TYPE, '',
];
const EXTENSIONS = [
  'jpg', 'JPG', 'jpeg', 'png', 'PnG', 'webp', 'mp4', 'webm', 'heic', 'HEIF', 'mov', 'MOV', 'pdf', 'docx',
  'txt', 'zip', 'exe', 'svg', 'html', 'jpg.exe', 'exe.jpg', 'jpg ', 'jpg.', '',
];
const HOSTILE_PARTS = ['..', '../', '..\\', '/', '\\', '/etc/', 'C:\\', '~', '%2e%2e', ':', '*', '?', '"', '<', '>', '|', ' ', '\u0000'];

// Base names always contain an uppercase marker so a leak into an (all lowercase) output path is detectable.
const hostileBase = fc
  .tuple(fc.array(fc.constantFrom(...HOSTILE_PARTS), { maxLength: 4 }), fc.string({ maxLength: 6 }))
  .map(([parts, s]) => `${parts.join('')}ZQ${s}`);

const anyEntry = fc.oneof(
  // Exact allowlist pair with a hostile name.
  fc.tuple(hostileBase, fc.constantFrom(...ALLOWED)).map(([b, [ext, mimeType]]) => ({ name: `${b}.${ext}`, mimeType })),
  // Any extension with any mimeType.
  fc
    .tuple(hostileBase, fc.constantFrom(...EXTENSIONS), fc.constantFrom(...MIME_TYPES))
    .map(([b, ext, mimeType]) => ({ name: ext === '' ? b : `${b}.${ext}`, mimeType })),
  // Arbitrary strings.
  fc.record({ name: fc.string({ maxLength: 20 }), mimeType: fc.string({ maxLength: 20 }) }),
  // Subfolders.
  hostileBase.map((name) => ({ name, mimeType: FOLDER_MIME_TYPE })),
);

const listingArb = (maxLength) =>
  fc.array(anyEntry, { maxLength }).map((entries) => entries.map((e, i) => ({ id: `id${i}`, size: 1024, ...e })));

const prefixArb = fc.constantFrom('hero', 'voluntario');
const FOLDER_LABEL = { hero: 'hero', voluntario: 'voluntarios' };

let tinyImage;
const dirs = [];
beforeAll(async () => {
  tinyImage = await sharp({ create: { width: 8, height: 6, channels: 3, background: { r: 10, g: 200, b: 90 } } })
    .png()
    .toBuffer();
});
afterAll(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

function recordingDrive(listing, content) {
  const downloads = [];
  return {
    downloads,
    async listFiles() {
      return listing;
    },
    async downloadFile(id) {
      downloads.push(id);
      return content;
    },
  };
}

describe('Feature: ppp-sense-sostre-website, Property 40: The media allowlist never accepts a non-allowed extension or mimeType', () => {
  // **Validates: Requirements 20.15, 20.16, 23.2, 23.3, 24.2, 24.3**
  it('selectImagesOnly returns only images and one warning per ignored entry with the expected reason', () => {
    fc.assert(
      fc.property(fc.constantFrom('hero', 'voluntarios'), listingArb(12), (label, listing) => {
        const { images, warnings } = selectImagesOnly(label, listing);
        expect(images.length + warnings.length).toBe(listing.length);

        const ignored = [];
        for (const file of listing) {
          const { kind, reason } = classifyMedia(file);
          if (kind === 'image') continue;
          if (kind === 'video') ignored.push({ type: 'skipped-file', folderLabel: label, fileName: file.name, reason: 'images-only' });
          else if (reason === 'folder') ignored.push({ type: 'nested-folder', dogName: label, folderLabel: label, folderName: file.name });
          else ignored.push({ type: 'skipped-file', folderLabel: label, fileName: file.name, reason });
        }
        expect(images).toEqual(listing.filter((f) => classifyMedia(f).kind === 'image'));
        expect(warnings).toEqual(ignored);
        // An allowed video is never reported with its classifyMedia reason.
        expect(warnings.some((w) => w.reason === 'allowed')).toBe(false);
      }),
      { numRuns: 200 },
    );
  });

  // **Validates: Requirements 19.6, 20.21, 23.2, 23.3, 24.2, 24.3**
  it('processSitePhotos downloads exactly the entries returned by selectImagesOnly', async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), 'site-p40-'));
    dirs.push(outDir);
    await fc.assert(
      fc.asyncProperty(prefixArb, listingArb(10), async (prefix, listing) => {
        // Undecodable content: the pipeline must still only download selected images, and write nothing.
        const drive = recordingDrive(listing, Buffer.from('not an image'));
        const { photos, warnings } = await processSitePhotos({ folderId: 'f', prefix, driveClient: drive, outDir });
        const expected = selectImagesOnly(FOLDER_LABEL[prefix], listing).images.map((f) => f.id);
        expect([...drive.downloads].sort()).toEqual([...expected].sort());
        expect(new Set(drive.downloads).size).toBe(drive.downloads.length);
        expect(photos).toEqual([]);
        expect(warnings.filter((w) => w.type === 'corrupt-image')).toHaveLength(expected.length);
      }),
      { numRuns: 100 },
    );
    expect(await readdir(outDir)).toEqual([]);
  });
});

describe('Feature: ppp-sense-sostre-website, Property 37: Output paths are generated and confined to the output directory', () => {
  // **Validates: Requirements 19.6, 20.21, 23.2, 24.2, 24.7**
  it(
    'hero and voluntario paths match the generated pattern, carry no Drive name and stay inside outDir',
    async () => {
      await fc.assert(
        fc.asyncProperty(prefixArb, listingArb(4), async (prefix, listing) => {
          const outDir = await mkdtemp(path.join(tmpdir(), 'site-p37-'));
          try {
            const drive = recordingDrive(listing, tinyImage);
            const { photos } = await processSitePhotos({ folderId: 'f', prefix, driveClient: drive, outDir });
            expect(photos).toHaveLength(drive.downloads.length);

            const pattern = new RegExp(`^images/${prefix}-\\d+-\\d+\\.jpg$`);
            const root = path.resolve(outDir);
            const rels = photos.flatMap((p) => [p.path, ...p.variants.map((v) => v.path)]);
            for (const rel of rels) {
              expect(rel).toMatch(pattern);
              expect(rel).not.toContain('ZQ');
              const abs = path.resolve(root, rel);
              expect(path.relative(root, abs).startsWith('..')).toBe(false);
              expect(abs.startsWith(root + path.sep)).toBe(true);
            }
            photos.forEach((p, i) => expect(p.path).toBe(`images/${prefix}-${i + 1}-8.jpg`));

            // Only the generated files exist, all under images/.
            const top = await readdir(outDir);
            if (photos.length === 0) expect(top).toEqual([]);
            else {
              expect(top).toEqual(['images']);
              expect((await readdir(path.join(outDir, 'images'))).sort()).toEqual(
                [...new Set(rels)].map((r) => r.slice('images/'.length)).sort(),
              );
            }
          } finally {
            await rm(outDir, { recursive: true, force: true });
          }
        }),
        { numRuns: 100 },
      );
    },
    120_000,
  );
});
