import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import fc from 'fast-check';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { FOLDER_MIME_TYPE } from '../../src/domain/media.js';
import { buildDogMedia } from '../../src/images/photoPipeline.js';

const PERIOD = '202612';
const NUM_RUNS = 100;
const TIMEOUT = 120_000;

// Tiny source images with distinct sizes so each photo can be traced back to its source file.
const SOURCES = {};
beforeAll(async () => {
  const make = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 10, g: 120, b: 200 } } });
  SOURCES.jpg = { buffer: await make(10, 8).jpeg().toBuffer(), width: 10, height: 8 };
  SOURCES.png = { buffer: await make(12, 6).png().toBuffer(), width: 12, height: 6 };
  SOURCES.webp = { buffer: await make(14, 10).webp().toBuffer(), width: 14, height: 10 };
});

const CORRUPT = [Buffer.from('not an image'), Buffer.alloc(0), Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01])];

// File kinds a Dog_Folder may contain. `download` marks allowed Image_Files (they are downloaded);
// `valid` marks the ones whose content decodes.
const KINDS = {
  validJpg: { ext: 'jpg', mimeType: 'image/jpeg', source: 'jpg', download: true, valid: true },
  validJpeg: { ext: 'JPEG', mimeType: 'image/jpeg', source: 'jpg', download: true, valid: true },
  validPng: { ext: 'png', mimeType: 'image/png', source: 'png', download: true, valid: true },
  validWebp: { ext: 'webp', mimeType: 'image/webp', source: 'webp', download: true, valid: true },
  corruptJpg: { ext: 'jpg', mimeType: 'image/jpeg', corrupt: 0, download: true, valid: false },
  corruptPng: { ext: 'png', mimeType: 'image/png', corrupt: 1, download: true, valid: false },
  corruptWebp: { ext: 'webp', mimeType: 'image/webp', corrupt: 2, download: true, valid: false },
  heic: { ext: 'heic', mimeType: 'image/heic', source: 'jpg', download: false },
  movMismatch: { ext: 'mov', mimeType: 'video/mp4', source: 'jpg', download: false }, // real MOVs are videos (transcoded)
  gif: { ext: 'gif', mimeType: 'image/gif', source: 'png', download: false },
  txt: { ext: 'txt', mimeType: 'text/plain', source: 'png', download: false },
  mismatch: { ext: 'png', mimeType: 'image/jpeg', source: 'jpg', download: false },
  noExt: { ext: '', mimeType: 'image/jpeg', source: 'jpg', download: false },
  nested: { ext: '', mimeType: FOLDER_MIME_TYPE, download: false, folder: true },
};
const KIND_NAMES = Object.keys(KINDS);

const baseNameArb = fc.constantFrom('foto', 'IMG_0001', '../../evil', 'a b', 'perro', 'x');

const folderFileArb = fc.record({ kind: fc.constantFrom(...KIND_NAMES), base: baseNameArb });

function buildListing(specs) {
  const contents = new Map();
  const files = specs.map((spec, i) => {
    const kind = KINDS[spec.kind];
    const id = `file-${i}`;
    const name = kind.ext ? `${spec.base}.${kind.ext}` : spec.base;
    if (kind.corrupt !== undefined) contents.set(id, CORRUPT[kind.corrupt]);
    else if (kind.source) contents.set(id, SOURCES[kind.source].buffer);
    return { id, name, mimeType: kind.mimeType };
  });
  return { files, contents };
}

function mockDrive({ folders, looseFiles = [], listings, contents }) {
  const downloads = [];
  return {
    downloads,
    async listPicturesEntries() {
      return { folders, looseFiles };
    },
    async listFiles(folderId) {
      return listings.get(folderId) ?? [];
    },
    async downloadFile(fileId) {
      downloads.push(fileId);
      if (!contents.has(fileId)) throw new Error(`unexpected download of ${fileId}`);
      return contents.get(fileId);
    },
  };
}

async function withOutDir(fn) {
  const outDir = await mkdtemp(path.join(tmpdir(), 'photos-prop-'));
  try {
    return await fn(outDir);
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
}

describe('photo pipeline properties', () => {
  // Feature: ppp-sense-sostre-website, Property 9: Downloaded photos are exactly the matched folder's image files
  // **Validates: Requirements 4.3, 4.5, 4.6, 4.8, 4.10**
  it(
    'Property 9: photos correspond exactly to the decodable Image_Files of the matched folder',
    async () => {
      await fc.assert(
        fc.asyncProperty(fc.array(folderFileArb, { maxLength: 8 }), async (specs) => {
          const { files, contents } = buildListing(specs);
          const driveClient = mockDrive({
            folders: [{ id: 'f-luna', name: `${PERIOD}_Luna`, mimeType: FOLDER_MIME_TYPE }],
            listings: new Map([['f-luna', files]]),
            contents,
          });

          await withOutDir(async (outDir) => {
            const { dogs, warnings } = await buildDogMedia({
              dogs: [{ id: 'd1', name: 'Luna' }],
              picturesFolderId: 'pics',
              period: PERIOD,
              driveClient,
              outDir,
              stripVideoMetadata: async (b) => b,
            });

            const kinds = specs.map((s) => KINDS[s.kind]);
            const expectedDownloads = files.filter((_, i) => kinds[i].download).map((f) => f.id);
            const validSources = kinds.filter((k) => k.download && k.valid).map((k) => SOURCES[k.source]);

            // Only allowed Image_Files are downloaded, in folder order; skipped files never are.
            expect(driveClient.downloads).toEqual(expectedDownloads);

            const { photos } = dogs[0];
            expect(photos).toHaveLength(validSources.length);
            photos.forEach((photo, i) => {
              expect(photo.width).toBe(validSources[i].width);
              expect(photo.height).toBe(validSources[i].height);
              // Output names come only from slug, sequence number and width.
              for (const v of photo.variants) expect(v.path).toBe(`images/luna-${i + 1}-${v.width}.jpg`);
              expect(photo.path).toBe(photo.variants[photo.variants.length - 1].path);
            });

            // Files on disk are exactly the variants of the published photos.
            const expectedFiles = photos.flatMap((p) => p.variants.map((v) => path.basename(v.path))).sort();
            const written = validSources.length > 0 ? (await readdir(path.join(outDir, 'images'))).sort() : [];
            expect(written).toEqual(expectedFiles);

            const count = (type) => warnings.filter((w) => w.type === type).length;
            expect(count('corrupt-image')).toBe(kinds.filter((k) => k.download && !k.valid).length);
            expect(count('skipped-file')).toBe(kinds.filter((k) => !k.download && !k.folder).length);
            expect(count('nested-folder')).toBe(kinds.filter((k) => k.folder).length);
            expect(count('no-photos')).toBe(validSources.length === 0 ? 1 : 0);
          });
        }),
        { numRuns: NUM_RUNS },
      );
    },
    TIMEOUT,
  );

  // Feature: ppp-sense-sostre-website, Property 10: Valid dogs are always included regardless of photo-matching warnings
  // **Validates: Requirements 4.3, 4.5, 4.6, 4.8, 4.10**
  it(
    'Property 10: every input dog is returned, and dogs without photos get one no-photos warning',
    async () => {
      const NAME_POOL = ['Luna', 'Toby', 'Kira', 'Roïbos', 'Max', 'Nala'];
      // Per dog: no folder, folder with zero usable images, folder with a valid image.
      const arrangementArb = fc.constantFrom('none', 'empty', 'skippedOnly', 'corruptOnly', 'valid');
      const scenarioArb = fc
        .uniqueArray(fc.constantFrom(...NAME_POOL), { minLength: 1, maxLength: NAME_POOL.length })
        .chain((names) =>
          fc.record({
            names: fc.constant(names),
            arrangements: fc.array(arrangementArb, { minLength: names.length, maxLength: names.length }),
            unmatched: fc.uniqueArray(fc.constantFrom('Fantasma', 'Nadie', 'Otro'), { maxLength: 3 }),
            otherPeriod: fc.boolean(),
            invalidName: fc.boolean(),
            looseFiles: fc.nat({ max: 2 }),
          }),
        );

      await fc.assert(
        fc.asyncProperty(scenarioArb, async (scenario) => {
          const folders = [];
          const listings = new Map();
          const contents = new Map();
          scenario.names.forEach((name, i) => {
            const arrangement = scenario.arrangements[i];
            if (arrangement === 'none') return;
            const id = `f${i}`;
            folders.push({ id, name: `${PERIOD}_${name.toUpperCase()}`, mimeType: FOLDER_MIME_TYPE });
            const files = [];
            if (arrangement === 'skippedOnly') files.push({ id: `${id}-h`, name: 'a.heic', mimeType: 'image/heic' });
            if (arrangement === 'corruptOnly') {
              files.push({ id: `${id}-c`, name: 'a.jpg', mimeType: 'image/jpeg' });
              contents.set(`${id}-c`, CORRUPT[0]);
            }
            if (arrangement === 'valid') {
              files.push({ id: `${id}-v`, name: 'a.png', mimeType: 'image/png' });
              contents.set(`${id}-v`, SOURCES.png.buffer);
            }
            listings.set(id, files);
          });
          scenario.unmatched.forEach((name, i) => {
            folders.push({ id: `u${i}`, name: `${PERIOD}_${name}`, mimeType: FOLDER_MIME_TYPE });
          });
          // selectPeriodFolders requires at least one Dog_Folder of the Period.
          if (!folders.some((f) => f.name.startsWith(`${PERIOD}_`))) {
            folders.push({ id: 'u-fallback', name: `${PERIOD}_Fantasma`, mimeType: FOLDER_MIME_TYPE });
          }
          if (scenario.otherPeriod) folders.push({ id: 'old', name: '202611_Luna', mimeType: FOLDER_MIME_TYPE });
          if (scenario.invalidName) folders.push({ id: 'bad', name: 'Carpeta rara', mimeType: FOLDER_MIME_TYPE });
          const looseFiles = Array.from({ length: scenario.looseFiles }, (_, i) => ({
            id: `l${i}`,
            name: `suelta-${i}.jpg`,
            mimeType: 'image/jpeg',
          }));

          const driveClient = mockDrive({ folders, looseFiles, listings, contents });
          const inputDogs = scenario.names.map((name, i) => ({ id: `d${i}`, name }));

          await withOutDir(async (outDir) => {
            const { dogs, warnings } = await buildDogMedia({
              dogs: inputDogs,
              picturesFolderId: 'pics',
              period: PERIOD,
              driveClient,
              outDir,
            });

            expect(dogs).toHaveLength(inputDogs.length);
            expect(dogs.map((d) => d.id)).toEqual(inputDogs.map((d) => d.id));
            expect(dogs.map((d) => d.name)).toEqual(inputDogs.map((d) => d.name));

            dogs.forEach((dog, i) => {
              const expectPhotos = scenario.arrangements[i] === 'valid' ? 1 : 0;
              expect(dog.photos).toHaveLength(expectPhotos);
              expect(Array.isArray(dog.videos)).toBe(true);
              const noPhotos = warnings.filter((w) => w.type === 'no-photos' && w.dogName === dog.name);
              expect(noPhotos).toHaveLength(expectPhotos === 0 ? 1 : 0);
            });

            // Loose files are reported and never downloaded.
            expect(warnings.filter((w) => w.type === 'loose-file')).toHaveLength(scenario.looseFiles);
            for (const id of driveClient.downloads) expect(id.startsWith('l')).toBe(false);
          });
        }),
        { numRuns: NUM_RUNS },
      );
    },
    TIMEOUT,
  );
});
