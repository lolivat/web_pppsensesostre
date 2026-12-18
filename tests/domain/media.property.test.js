// Feature: ppp-sense-sostre-website, Property 27: Media classification returns image, video or ignored with a reason, and requires extension and mimeType to agree
// Feature: ppp-sense-sostre-website, Property 28: Video size policy follows the thresholds
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  classifyMedia,
  selectMedia,
  videoSizePolicy,
  FOLDER_MIME_TYPE,
  VIDEO_WARN_BYTES,
  VIDEO_MAX_BYTES,
} from '../../src/domain/media.js';

const RUNS = { numRuns: 200 };
const MiB = 1024 * 1024;

// Independent oracle: the closed pairing of extension -> mimeType from Requirements 4.8 / 4.9 / 17.1.
const PAIRS = {
  jpg: { mimeType: 'image/jpeg', kind: 'image' },
  jpeg: { mimeType: 'image/jpeg', kind: 'image' },
  png: { mimeType: 'image/png', kind: 'image' },
  webp: { mimeType: 'image/webp', kind: 'image' },
  mp4: { mimeType: 'video/mp4', kind: 'video' },
  webm: { mimeType: 'video/webm', kind: 'video' },
};
const IGNORED_REASONS = new Set([
  'extension-not-allowed',
  'mimetype-not-allowed',
  'type-mismatch',
  'heic-unsupported',
  'mov-unsupported',
  'folder',
]);
const KNOWN_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
  'text/plain',
  'application/octet-stream',
  FOLDER_MIME_TYPE,
];
const KNOWN_EXTENSIONS = [
  'jpg', 'jpeg', 'png', 'webp', 'mp4', 'webm',
  'heic', 'heif', 'mov', 'gif', 'svg', 'pdf', 'txt', 'exe', 'html',
];

function oracleExtension(name) {
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return '';
  return name.slice(dot + 1).toLowerCase();
}

function oracleKind(name, mimeType) {
  const pair = PAIRS[oracleExtension(name)];
  return pair && pair.mimeType === mimeType ? pair.kind : 'ignored';
}

// Randomises the case of every character so `.JPG`, `.Jpg`, etc. are exercised.
const randomCase = (s) =>
  fc
    .array(fc.boolean(), { minLength: s.length, maxLength: s.length })
    .map((flags) => [...s].map((c, i) => (flags[i] ? c.toUpperCase() : c)).join(''));

const baseName = fc.stringMatching(/^[A-Za-z0-9 _-]{1,20}$/);
const extension = fc.oneof(
  fc.constantFrom(...KNOWN_EXTENSIONS).chain(randomCase),
  fc.stringMatching(/^[A-Za-z0-9]{1,5}$/),
);
const fileName = fc.oneof(
  { weight: 4, arbitrary: fc.tuple(baseName, extension).map(([b, e]) => `${b}.${e}`) },
  { weight: 1, arbitrary: fc.string({ maxLength: 30 }) },
);
const mimeType = fc.oneof(
  { weight: 4, arbitrary: fc.constantFrom(...KNOWN_MIME_TYPES) },
  { weight: 1, arbitrary: fc.string({ maxLength: 30 }) },
);
const driveFile = fc.record({ name: fileName, mimeType, size: fc.nat() });

const NON_IMAGE_NOR_SPECIAL_MIME = KNOWN_MIME_TYPES.filter(
  (m) => !m.startsWith('image/') && m !== 'video/quicktime' && m !== FOLDER_MIME_TYPE,
);

describe('Property 27: media classification', () => {
  // **Validates: Requirements 4.8, 4.9, 4.11, 4.13, 4.15, 17.1, 17.5**
  it('returns image/video iff extension and mimeType agree, otherwise ignored with a known reason', () => {
    fc.assert(
      fc.property(driveFile, (file) => {
        const result = classifyMedia(file);
        expect(result.kind).toBe(oracleKind(file.name, file.mimeType));
        if (result.kind === 'ignored') {
          expect(IGNORED_REASONS.has(result.reason)).toBe(true);
        } else {
          expect(result.reason).toBe('allowed');
        }
      }),
      RUNS,
    );
  });

  it('accepts every allowlisted extension in any letter case with its paired mimeType', () => {
    const entries = fc.constantFrom(...Object.entries(PAIRS));
    fc.assert(
      fc.property(baseName, entries.chain(([ext, p]) => randomCase(ext).map((e) => [e, p])), (b, [ext, p]) => {
        expect(classifyMedia({ name: `${b}.${ext}`, mimeType: p.mimeType })).toEqual({
          kind: p.kind,
          reason: 'allowed',
        });
      }),
      RUNS,
    );
  });

  it('rejects .jpg with a non-image mimeType as type-mismatch or mimetype-not-allowed', () => {
    fc.assert(
      fc.property(
        baseName,
        randomCase('jpg'),
        fc.oneof(
          fc.constantFrom(...NON_IMAGE_NOR_SPECIAL_MIME),
          fc.string({ maxLength: 20 }).filter(
            (m) => !m.toLowerCase().startsWith('image/') && m.toLowerCase() !== 'video/quicktime' && m !== FOLDER_MIME_TYPE,
          ),
        ),
        (b, ext, m) => {
          const result = classifyMedia({ name: `${b}.${ext}`, mimeType: m });
          expect(result.kind).toBe('ignored');
          expect(['type-mismatch', 'mimetype-not-allowed']).toContain(result.reason);
        },
      ),
      RUNS,
    );
  });

  it('reports HEIC/HEIF as heic-unsupported', () => {
    const heicByExt = fc
      .tuple(baseName, fc.constantFrom('heic', 'heif').chain(randomCase), mimeType.filter((m) => m !== FOLDER_MIME_TYPE))
      .map(([b, e, m]) => ({ name: `${b}.${e}`, mimeType: m }));
    const heicByMime = fc
      .tuple(fileName, fc.constantFrom('image/heic', 'image/heif'))
      .map(([n, m]) => ({ name: n, mimeType: m }));
    fc.assert(
      fc.property(fc.oneof(heicByExt, heicByMime), (file) => {
        expect(classifyMedia(file)).toEqual({ kind: 'ignored', reason: 'heic-unsupported' });
      }),
      RUNS,
    );
  });

  it('reports .mov and video/quicktime as mov-unsupported', () => {
    const notHeicOrFolder = (m) => m !== FOLDER_MIME_TYPE && !m.toLowerCase().startsWith('image/hei');
    const movByExt = fc
      .tuple(baseName, randomCase('mov'), mimeType.filter(notHeicOrFolder))
      .map(([b, e, m]) => ({ name: `${b}.${e}`, mimeType: m }));
    const movByMime = fc
      .tuple(fileName.filter((n) => !['heic', 'heif'].includes(oracleExtension(n))))
      .map(([n]) => ({ name: n, mimeType: 'video/quicktime' }));
    fc.assert(
      fc.property(fc.oneof(movByExt, movByMime), (file) => {
        expect(classifyMedia(file)).toEqual({ kind: 'ignored', reason: 'mov-unsupported' });
      }),
      RUNS,
    );
  });

  it('reports any entry with the folder mimeType as folder, whatever its name', () => {
    fc.assert(
      fc.property(fileName, (name) => {
        expect(classifyMedia({ name, mimeType: FOLDER_MIME_TYPE })).toEqual({ kind: 'ignored', reason: 'folder' });
      }),
      RUNS,
    );
  });

  it('selectMedia places each file in exactly one bucket and emits one warning per ignored file', () => {
    fc.assert(
      fc.property(baseName, fc.array(driveFile, { maxLength: 25 }), (dogName, files) => {
        const { images, videos, warnings } = selectMedia(dogName, files);
        expect(images.length + videos.length + warnings.length).toBe(files.length);

        const expectedImages = files.filter((f) => oracleKind(f.name, f.mimeType) === 'image');
        const expectedVideos = files.filter((f) => oracleKind(f.name, f.mimeType) === 'video');
        const ignored = files.filter((f) => oracleKind(f.name, f.mimeType) === 'ignored');
        expect(images).toEqual(expectedImages);
        expect(videos).toEqual(expectedVideos);
        expect(warnings).toHaveLength(ignored.length);

        warnings.forEach((w, i) => {
          const f = ignored[i];
          expect(w.dogName).toBe(dogName);
          if (f.mimeType === FOLDER_MIME_TYPE) {
            expect(w).toMatchObject({ type: 'nested-folder', folderName: f.name });
          } else {
            expect(w).toMatchObject({ type: 'skipped-file', fileName: f.name });
            expect(IGNORED_REASONS.has(w.reason)).toBe(true);
          }
        });
      }),
      RUNS,
    );
  });
});

describe('Property 28: video size policy', () => {
  // **Validates: Requirements 17.3, 17.4**
  const oraclePolicy = (size) => (size <= 50 * MiB ? 'include' : size <= 100 * MiB ? 'include-with-warning' : 'exclude');

  it('thresholds are 50 MiB and 100 MiB', () => {
    expect(VIDEO_WARN_BYTES).toBe(50 * MiB);
    expect(VIDEO_MAX_BYTES).toBe(100 * MiB);
  });

  it('follows the thresholds for any non-negative size, including exact boundaries', () => {
    const nearBoundary = fc
      .tuple(fc.constantFrom(0, 50 * MiB, 100 * MiB), fc.integer({ min: -2, max: 2 }))
      .map(([b, d]) => b + d)
      .filter((n) => n >= 0);
    const size = fc.oneof(
      nearBoundary,
      fc.integer({ min: 0, max: 200 * MiB }),
      fc.maxSafeNat(),
    );
    fc.assert(
      fc.property(size, (s) => {
        expect(videoSizePolicy(s)).toBe(oraclePolicy(s));
      }),
      RUNS,
    );
  });
});
