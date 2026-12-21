// Property 37 for the dog photo and video pipelines (task 5.13). The hero/voluntario paths are covered
// by tests/security/sitePhotos.property.test.js.

import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import fc from 'fast-check';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { classifyMedia, fileExtension, FOLDER_MIME_TYPE } from '../../src/domain/media.js';
import { buildDogMedia } from '../../src/images/photoPipeline.js';
import { normalizeName } from '../../src/matching/normalizeName.js';
import { videoOutputPath } from '../../src/images/videoPipeline.js';
import { confinedPath, variantPath } from '../../src/images/writeVariants.js';
import { ValidationError } from '../../src/errors.js';

const PERIOD = '202405';
const HOSTILE_PARTS = [
  '..', '../', '..\\', '/', '\\', '/etc/', 'C:\\', '\\\\server\\share\\', '~', '%2e%2e', ':', '*', '?', '"', '<', '>',
  '|', ' ', '\u0000', '.',
];
const ALLOWED = [
  ['jpg', 'image/jpeg'],
  ['JPEG', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
  ['mp4', 'video/mp4'],
  ['WebM', 'video/webm'],
];
const OTHER = [
  ['mov', 'video/mp4'], // mismatched pair; real MOVs are transcoded (tests/images/videoPipeline.test.js)
  ['heic', 'image/heic'],
  ['pdf', 'application/pdf'],
  ['jpg', 'text/html'],
  ['', ''],
];

// Drive base names always carry the uppercase marker 'ZQ'; generated paths are lowercase, so a leak is detectable.
const hostileBase = fc
  .tuple(fc.array(fc.constantFrom(...HOSTILE_PARTS), { maxLength: 4 }), fc.string({ maxLength: 6 }))
  .map(([parts, s]) => `${parts.join('')}ZQ${s}`);

const hostileName = (pairs) =>
  fc.tuple(hostileBase, fc.constantFrom(...pairs)).map(([b, [ext, mimeType]]) => ({ name: ext ? `${b}.${ext}` : b, mimeType }));

// Folder entry: allowlisted media (some images corrupt), other files and nested subfolders, all hostile.
const entryArb = fc.oneof(
  { weight: 4, arbitrary: fc.tuple(hostileName(ALLOWED), fc.boolean()).map(([e, corrupt]) => ({ ...e, corrupt })) },
  { weight: 1, arbitrary: hostileName(OTHER).map((e) => ({ ...e, corrupt: false })) },
  { weight: 1, arbitrary: hostileBase.map((name) => ({ name, mimeType: FOLDER_MIME_TYPE, corrupt: false })) },
);

// Dog names mixing hostile parts with ordinary names (may slugify to the same base or to 'perro').
const dogNameArb = fc
  .tuple(fc.array(fc.constantFrom(...HOSTILE_PARTS), { maxLength: 3 }), fc.constantFrom('Luna', 'Rex', 'Ñoño', 'Toby', '¡¿?!', 'C:'))
  .map(([parts, n]) => `${parts.join('')}${n}`);

const scenarioArb = fc.record({
  // Unique normalized names: two Sheet rows with the same name would both match the same folder.
  dogs: fc.uniqueArray(
    fc.record({ name: dogNameArb, hasFolder: fc.boolean(), entries: fc.array(entryArb, { maxLength: 4 }) }),
    { minLength: 1, maxLength: 3, selector: (dog) => normalizeName(dog.name) },
  ),
  looseFiles: fc.array(hostileName([...ALLOWED, ...OTHER]), { maxLength: 2 }),
});

let tinyImage;
beforeAll(async () => {
  tinyImage = await sharp({ create: { width: 8, height: 6, channels: 3, background: { r: 10, g: 200, b: 90 } } })
    .png()
    .toBuffer();
});

async function listRecursive(dir, prefix = '') {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...(await listRecursive(path.join(dir, entry.name), rel)));
    else out.push(rel);
  }
  return out;
}

function buildDrive({ dogs, looseFiles }) {
  const folders = [];
  const listings = new Map();
  const content = new Map();
  const fileNames = looseFiles.map((f) => f.name);
  dogs.forEach((dog, d) => {
    if (!dog.hasFolder) return;
    const folderId = `folder${d}`;
    folders.push({ id: folderId, name: `${PERIOD}_${dog.name}`, mimeType: FOLDER_MIME_TYPE });
    const listing = dog.entries.map((e, i) => {
      const id = `d${d}f${i}`;
      const kind = classifyMedia(e).kind;
      content.set(id, kind === 'image' && !e.corrupt ? tinyImage : Buffer.from(`bytes of ${id}`));
      fileNames.push(e.name);
      return { id, name: e.name, mimeType: e.mimeType, size: 2048 };
    });
    listings.set(folderId, listing);
  });
  // Always-unmatched hostile Dog_Folder so the Period has at least one folder.
  folders.push({ id: 'hostile', name: `${PERIOD}_ZQ../../..\\etc`, mimeType: FOLDER_MIME_TYPE });
  listings.set('hostile', []);
  return {
    listings,
    content,
    fileNames,
    async listPicturesEntries() {
      return { folders, looseFiles: looseFiles.map((f, i) => ({ id: `loose${i}`, ...f })) };
    },
    async listFiles(id) {
      return listings.get(id) ?? [];
    },
    async downloadFile(id) {
      if (!content.has(id)) throw new Error(`unexpected download ${id}`);
      return content.get(id);
    },
  };
}

describe('Feature: ppp-sense-sostre-website, Property 37: Output paths are generated and confined to the output directory', () => {
  // **Validates: Requirements 20.12**
  it(
    'dog photo and video paths follow the generated pattern, never carry Drive names and stay inside outDir',
    async () => {
      await fc.assert(
        fc.asyncProperty(scenarioArb, async (scenario) => {
          const root = await mkdtemp(path.join(tmpdir(), 'out-p37-'));
          try {
            const outDir = path.join(root, 'out');
            const sentinelDir = path.join(root, 'sentinel');
            await mkdir(outDir);
            await mkdir(sentinelDir);
            await writeFile(path.join(sentinelDir, 'keep.txt'), 'sentinel');

            const drive = buildDrive(scenario);
            const dogs = scenario.dogs.map((dog, i) => ({ id: `dog${i}`, name: dog.name }));
            const result = await buildDogMedia({ dogs, picturesFolderId: 'pics', period: PERIOD, driveClient: drive, outDir, stripVideoMetadata: async (b) => b });

            const resolvedOut = path.resolve(outDir);
            const allPaths = [];
            for (const dog of result.dogs) {
              const { slug } = dog;
              expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
              dog.photos.forEach((photo, i) => {
                for (const v of photo.variants) expect(v.path).toBe(`images/${slug}-${i + 1}-${v.width}.jpg`);
                expect(photo.path).toBe(`images/${slug}-${i + 1}-8.jpg`);
                allPaths.push(photo.path, ...photo.variants.map((v) => v.path));
              });
              dog.videos.forEach((video, i) => {
                expect(video.path).toMatch(new RegExp(`^videos/${slug}-${i + 1}\\.(mp4|webm)$`));
                allPaths.push(video.path);
              });
            }

            for (const rel of allPaths) {
              expect(rel).toMatch(/^(images|videos)\/[a-z0-9]+(?:-[a-z0-9]+)*-\d+(-\d+)?\.(jpg|mp4|webm)$/);
              expect(rel).not.toContain('ZQ');
              for (const name of drive.fileNames) expect(rel.includes(name)).toBe(false);
              const abs = path.resolve(resolvedOut, rel);
              expect(abs.startsWith(resolvedOut + path.sep)).toBe(true);
            }

            // Video extensions come from the allowlist entry of the accepted Drive file, in order.
            const folderIds = new Map(scenario.dogs.map((d, i) => [i, `folder${i}`]));
            result.dogs.forEach((dog, d) => {
              if (!scenario.dogs[d].hasFolder) {
                expect(dog.photos).toEqual([]);
                expect(dog.videos).toEqual([]);
                return;
              }
              const accepted = drive.listings.get(folderIds.get(d)).filter((f) => classifyMedia(f).kind === 'video');
              expect(dog.videos.map((v) => v.path.split('.').pop())).toEqual(
                accepted.map((f) => fileExtension(f.name).toLowerCase()),
              );
            });

            // Exactly the reported files exist under outDir; nothing was written next to it.
            expect((await listRecursive(outDir)).sort()).toEqual([...new Set(allPaths)].sort());
            expect((await readdir(root)).sort()).toEqual(['out', 'sentinel']);
            expect(await readdir(sentinelDir)).toEqual(['keep.txt']);
            expect(await readFile(path.join(sentinelDir, 'keep.txt'), 'utf8')).toBe('sentinel');
          } finally {
            await rm(root, { recursive: true, force: true });
          }
        }),
        { numRuns: 100 },
      );
    },
    180_000,
  );

  // **Validates: Requirements 20.12**
  it('path helpers reject hostile names and paths escaping outDir', () => {
    fc.assert(
      fc.property(hostileBase, fc.integer({ min: 1, max: 99 }), (bad, n) => {
        expect(() => videoOutputPath(bad, n, 'mp4')).toThrow(ValidationError);
        expect(() => variantPath(`${bad}-${n}`, 800)).toThrow(ValidationError);
        expect(() => videoOutputPath('luna', n, bad)).toThrow(ValidationError);
        const outDir = path.join(tmpdir(), 'p37-out');
        expect(() => confinedPath(outDir, `../${bad}`)).toThrow(ValidationError);
        expect(() => confinedPath(outDir, path.resolve(tmpdir(), bad))).toThrow(ValidationError);
      }),
      { numRuns: 200 },
    );
  });
});
