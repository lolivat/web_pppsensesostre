import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { formatWarning, HEIC_HINT, MOV_HINT, imagesOnlyHint } from '../../src/report/warnings.js';
import { buildSummary } from '../../src/report/summary.js';

const RUNS = { numRuns: 100 };

const count = fc.nat({ max: 1_000_000 });
const name = fc.string({ minLength: 1, maxLength: 30 });
const fileName = fc
  .tuple(fc.string({ minLength: 1, maxLength: 20 }), fc.constantFrom('jpg', 'HEIC', 'mov', 'mp4', 'gif', 'txt'))
  .map(([base, ext]) => `${base}.${ext}`);
const rowNumber = fc.integer({ min: 2, max: 100_000 });
const sizeBytes = fc.nat({ max: 2 * 1024 * 1024 * 1024 });
const reason = fc.constantFrom(
  'heic-unsupported',
  'mov-unsupported',
  'images-only',
  'extension-not-allowed',
  'mime-mismatch',
  'unsupported-type',
);
// Dog folders use dogName; Hero_Folder and Volunteers_Folder warnings use folderLabel.
const folderSubject = fc.oneof(
  name.map((v) => ({ key: 'dogName', value: v })),
  fc.constantFrom('hero', 'voluntarios').map((v) => ({ key: 'folderLabel', value: v })),
);

describe('reporting properties', () => {
  // Feature: ppp-sense-sostre-website, Property 22: Build summary always reports the exact counts given
  // **Validates: Requirements 11.1, 11.3**
  it('Property 22: build summary always reports the exact counts given', () => {
    fc.assert(
      fc.property(count, count, count, count, count, (dogs, photos, videos, warnings, drafts) => {
        const summary = buildSummary(dogs, photos, videos, warnings, drafts);
        expect(summary).toContain(`Dogs published: ${dogs}.`);
        expect(summary).toContain(`Photos downloaded: ${photos}.`);
        expect(summary).toContain(`Videos downloaded: ${videos}.`);
        expect(summary).toContain(`Warnings: ${warnings}.`);
        expect(summary).toContain(`Textos en borrador: ${drafts}.`);
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 23: Warning messages always identify their subject
  // **Validates: Requirements 4.9, 4.10, 4.11, 4.12, 4.13, 4.15, 4.16, 11.2, 11.3, 17.3, 17.4, 17.5, 17.8, 23.3, 23.6, 24.3**
  it('Property 23: warning messages always identify their subject', () => {
    // Each case: [warning, substrings the message must contain]
    const warningCase = fc.oneof(
      rowNumber.map((r) => [{ type: 'missing-name', rowNumber: r }, [String(r)]]),
      name.map((f) => [{ type: 'unmatched-folder', folderName: f }, [f]]),
      name.map((d) => [{ type: 'no-photos', dogName: d }, [d]]),
      fc
        .tuple(fc.constantFrom('large-video', 'video-skipped'), name, fileName, sizeBytes)
        .map(([type, d, f, s]) => [{ type, dogName: d, fileName: f, sizeBytes: s }, [d, f]]),
      fc.tuple(folderSubject, fileName, reason).map(([subj, f, r]) => {
        const expected = [subj.value, f, r];
        if (r === 'heic-unsupported') expected.push('JPEG', 'Más compatible', HEIC_HINT);
        if (r === 'mov-unsupported') expected.push('MP4', 'Más compatible', MOV_HINT);
        if (r === 'images-only') expected.push(imagesOnlyHint(subj.value), 'solo acepta fotos');
        return [{ type: 'skipped-file', [subj.key]: subj.value, fileName: f, reason: r }, expected];
      }),
      fc
        .tuple(folderSubject, fileName)
        .map(([subj, f]) => [{ type: 'corrupt-image', [subj.key]: subj.value, fileName: f }, [subj.value, f]]),
      fileName.map((f) => [{ type: 'loose-file', fileName: f }, [f]]),
      fc
        .tuple(name, name)
        .map(([d, f]) => [{ type: 'nested-folder', dogName: d, folderName: f }, [d, f]]),
      name.map((f) => [{ type: 'invalid-folder-name', folderName: f }, [f]]),
      fc
        .tuple(rowNumber, name, fc.string({ maxLength: 10 }))
        .map(([r, d, raw]) => [{ type: 'invalid-age', rowNumber: r, dogName: d, rawValue: raw }, [String(r), d]]),
      name.map((d) => [{ type: 'invalid-instagram-url', dogName: d }, [d]]),
      fc.constant([{ type: 'hero-empty' }, ['hero']]),
      fc.constant([{ type: 'volunteers-empty' }, ['voluntarios']]),
      count.map((c) => [{ type: 'draft-content', count: c }, [String(c)]]),
    );

    fc.assert(
      fc.property(warningCase, ([warning, expected]) => {
        const message = formatWarning(warning);
        for (const part of expected) expect(message).toContain(part);
      }),
      RUNS,
    );
  });
});
