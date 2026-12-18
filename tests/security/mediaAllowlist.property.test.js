// Feature: ppp-sense-sostre-website, Property 40: The media allowlist never accepts a non-allowed extension or mimeType
// **Validates: Requirements 4.8, 4.9, 4.11, 4.15, 20.15, 20.16**
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { classifyMedia, selectMedia, MEDIA_ALLOWLIST, FOLDER_MIME_TYPE } from '../../src/domain/media.js';

const RUNS = { numRuns: 300 };

const ALLOWED_EXTS = MEDIA_ALLOWLIST.map((e) => e.extension);
const ALLOWED_MIMES = [...new Set(MEDIA_ALLOWLIST.map((e) => e.mimeType))];
const FORBIDDEN_EXTS = ['pdf', 'docx', 'txt', 'zip', 'exe', 'svg', 'html', 'heic', 'heif', 'mov', 'gif', 'js', 'avi', ''];
const OTHER_MIMES = [
  'application/pdf',
  'image/svg+xml',
  'text/html',
  'text/plain',
  'application/zip',
  'application/x-msdownload',
  'image/heic',
  'image/heif',
  'video/quicktime',
  'image/gif',
  'IMAGE/JPEG',
  'image/jpeg ',
  ' video/mp4',
  'image/jpeg; charset=binary',
  'image/*',
  'application/octet-stream',
  FOLDER_MIME_TYPE,
  '',
];

/** Randomly upper/lower-cases each character. */
const mixedCase = (s) =>
  fc.array(fc.boolean(), { minLength: s.length, maxLength: s.length }).map((flags) =>
    [...s].map((ch, i) => (flags[i] ? ch.toUpperCase() : ch.toLowerCase())).join(''),
  );

const anyExt = fc.constantFrom(...ALLOWED_EXTS, ...FORBIDDEN_EXTS).chain(mixedCase);
const basePart = fc.oneof(
  fc.constantFrom('foto', 'a', 'IMG_0001', 'perro', 'dir/sub', 'dir\\sub', '..', '.', ' ', 'a b'),
  fc.string({ maxLength: 8 }),
);
const suffix = fc.constantFrom('', '.', '..', ' ', '. ', '/', '\\', '\u0000', '\t');

// Names built from pieces: double extensions, trailing dots/spaces, separators, mixed case, or no extension.
const fileName = fc.oneof(
  fc
    .tuple(basePart, fc.array(anyExt, { minLength: 0, maxLength: 3 }), suffix)
    .map(([base, exts, tail]) => base + exts.map((e) => '.' + e).join('') + tail),
  fc.string({ maxLength: 20 }),
);
const mimeType = fc.oneof(
  fc.constantFrom(...ALLOWED_MIMES, ...OTHER_MIMES),
  fc.constantFrom(...ALLOWED_MIMES, ...OTHER_MIMES).chain(mixedCase),
  fc.string({ maxLength: 20 }),
);

describe('Property 40: media allowlist (security)', () => {
  it('accepts only exact allowlisted extension + paired mimeType', () => {
    fc.assert(
      fc.property(fileName, mimeType, (name, mime) => {
        const result = classifyMedia({ name, mimeType: mime });
        if (result.kind === 'ignored') {
          expect(typeof result.reason).toBe('string');
          expect(result.reason).not.toBe('allowed');
          return;
        }
        // Accepted: the final extension must be allowlisted and the mimeType exactly its pair.
        const lower = name.toLowerCase();
        const entry = MEDIA_ALLOWLIST.find(
          (e) => lower.endsWith('.' + e.extension) && lower.length > e.extension.length + 1,
        );
        expect(entry).toBeDefined();
        expect(mime).toBe(entry.mimeType);
        expect(result.kind).toBe(entry.kind);
        expect(['image', 'video']).toContain(result.kind);
      }),
      RUNS,
    );
  });

  it('never accepts a forbidden extension, whatever the mimeType', () => {
    const forbidden = fc
      .constantFrom(...FORBIDDEN_EXTS.filter((e) => e !== ''))
      .chain(mixedCase);
    fc.assert(
      fc.property(basePart, fc.option(fc.constantFrom(...ALLOWED_EXTS)), forbidden, mimeType, (base, inner, ext, mime) => {
        const name = (base || 'x') + (inner ? '.' + inner : '') + '.' + ext;
        expect(classifyMedia({ name, mimeType: mime }).kind).toBe('ignored');
      }),
      RUNS,
    );
  });

  it('never accepts a mimeType outside the allowed set, whatever the name', () => {
    const badMime = mimeType.filter((m) => !ALLOWED_MIMES.includes(m));
    fc.assert(
      fc.property(fileName, badMime, (name, mime) => {
        expect(classifyMedia({ name, mimeType: mime }).kind).toBe('ignored');
      }),
      RUNS,
    );
  });

  it('accepts every allowlisted extension (any case) with its paired mimeType', () => {
    const entryArb = fc.constantFrom(...MEDIA_ALLOWLIST);
    const safeBase = fc.constantFrom('foto', 'IMG_0001', 'perro luna', 'a.b');
    fc.assert(
      fc.property(safeBase, entryArb.chain((e) => fc.tuple(fc.constant(e), mixedCase(e.extension))), (base, [entry, ext]) => {
        expect(classifyMedia({ name: `${base}.${ext}`, mimeType: entry.mimeType })).toEqual({
          kind: entry.kind,
          reason: 'allowed',
        });
      }),
      RUNS,
    );
  });

  it('ignores any .mov file (any case) and any video/quicktime entry with reason mov-unsupported', () => {
    // Folder and HEIC checks take precedence by design, so they are excluded from the generated counterpart.
    const notFolderOrHeicMime = mimeType.filter(
      (m) => m !== FOLDER_MIME_TYPE && !/^image\/hei[cf]/i.test(m),
    );
    const movExt = mixedCase('mov');
    fc.assert(
      fc.property(basePart, movExt, notFolderOrHeicMime, (base, ext, mime) => {
        const result = classifyMedia({ name: `${base || 'x'}.${ext}`, mimeType: mime });
        expect(result).toEqual({ kind: 'ignored', reason: 'mov-unsupported' });
      }),
      RUNS,
    );
    const notHeicName = fileName.filter((n) => !/\.hei[cf]$/i.test(n));
    fc.assert(
      fc.property(notHeicName, (name) => {
        const result = classifyMedia({ name, mimeType: 'video/quicktime' });
        expect(result).toEqual({ kind: 'ignored', reason: 'mov-unsupported' });
      }),
      RUNS,
    );
  });

  it('only entries selected as images or videos are ever downloaded (mocked Drive client)', async () => {
    /** Mocked Drive client: records every downloadFile call. */
    function createMockDrive() {
      const calls = [];
      return {
        calls,
        async downloadFile(fileId) {
          calls.push(fileId);
          return Buffer.from('x');
        },
      };
    }

    /** Minimal harness mirroring the pipelines' contract: download only what selectMedia accepted. */
    async function downloadSelected(drive, dogName, entries) {
      const { images, videos, warnings } = selectMedia(dogName, entries);
      const outputs = [];
      for (const file of [...images, ...videos]) {
        await drive.downloadFile(file.id);
        outputs.push(file.id);
      }
      return { images, videos, warnings, outputs };
    }

    const entryArb = fc.oneof(
      fc.record({ name: fileName, mimeType }),
      fc.constantFrom(...MEDIA_ALLOWLIST).map((e) => ({ name: `ok.${e.extension}`, mimeType: e.mimeType })),
      fc.record({ name: fc.string({ maxLength: 10 }), mimeType: fc.constant(FOLDER_MIME_TYPE) }),
    );
    const entriesArb = fc
      .array(entryArb, { maxLength: 15 })
      .map((list) => list.map((e, i) => ({ ...e, id: `id-${i}` })));

    await fc.assert(
      fc.asyncProperty(entriesArb, async (entries) => {
        const drive = createMockDrive();
        const { images, videos, warnings, outputs } = await downloadSelected(drive, 'Luna', entries);

        const acceptedIds = entries
          .filter((e) => ['image', 'video'].includes(classifyMedia(e).kind))
          .map((e) => e.id);
        const selectedIds = [...images, ...videos].map((f) => f.id);

        expect([...selectedIds].sort()).toEqual([...acceptedIds].sort());
        expect([...drive.calls].sort()).toEqual([...acceptedIds].sort());
        expect([...outputs].sort()).toEqual([...acceptedIds].sort());
        // Every other entry produced exactly one warning and no download.
        expect(warnings.length).toBe(entries.length - acceptedIds.length);
        for (const e of entries) {
          if (!acceptedIds.includes(e.id)) expect(drive.calls).not.toContain(e.id);
        }
      }),
      RUNS,
    );
  });
});
