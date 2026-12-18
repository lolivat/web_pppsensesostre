import { describe, expect, it } from 'vitest';
import { formatWarning } from '../../src/report/warnings.js';
import { buildSummary } from '../../src/report/summary.js';

describe('formatWarning', () => {
  it('names the row for missing-name and the row and dog for invalid-age', () => {
    expect(formatWarning({ type: 'missing-name', rowNumber: 7 })).toContain('7');
    const msg = formatWarning({ type: 'invalid-age', rowNumber: 3, dogName: 'Roïbos', rawValue: '8 años' });
    expect(msg).toContain('3');
    expect(msg).toContain('Roïbos');
    expect(msg).toContain('8 años');
  });

  it('adds the HEIC hint', () => {
    const msg = formatWarning({ type: 'skipped-file', dogName: '202612_roïbos', fileName: 'IMG_1.HEIC', reason: 'heic-unsupported' });
    expect(msg).toContain('202612_roïbos');
    expect(msg).toContain('IMG_1.HEIC');
    expect(msg).toContain('heic-unsupported');
    expect(msg).toContain('JPEG');
    expect(msg).toContain('Más compatible');
  });

  it('adds the MOV hint', () => {
    const msg = formatWarning({ type: 'skipped-file', dogName: 'Luna', fileName: 'clip.mov', reason: 'mov-unsupported' });
    expect(msg).toContain('MP4');
    expect(msg).toContain('Más compatible');
    expect(msg).toContain('H.264');
  });

  it('states that the hero or voluntarios folder accepts only photos', () => {
    const msg = formatWarning({ type: 'skipped-file', dogName: 'voluntarios', fileName: 'a.mp4', reason: 'images-only' });
    expect(msg).toContain('voluntarios');
    expect(msg).toContain('a.mp4');
    expect(msg).toContain('solo acepta fotos');
  });

  it('includes sizes, counts and folder names', () => {
    expect(formatWarning({ type: 'large-video', dogName: 'Luna', fileName: 'v.mp4', sizeBytes: 60 * 1024 * 1024 })).toContain('60.0 MiB');
    expect(formatWarning({ type: 'draft-content', count: 12 })).toContain('12');
    expect(formatWarning({ type: 'hero-empty' })).toContain('hero');
    expect(formatWarning({ type: 'volunteers-empty' })).toContain('voluntarios');
    expect(formatWarning({ type: 'loose-file', fileName: 'x.jpg' })).toContain('x.jpg');
    expect(formatWarning({ type: 'invalid-folder-name', folderName: 'perros' })).toContain('perros');
    const nested = formatWarning({ type: 'nested-folder', dogName: 'Luna', folderName: 'extra' });
    expect(nested).toContain('Luna');
    expect(nested).toContain('extra');
    const corrupt = formatWarning({ type: 'corrupt-image', dogName: 'Luna', fileName: 'bad.jpg' });
    expect(corrupt).toContain('Luna');
    expect(corrupt).toContain('bad.jpg');
  });
});

describe('buildSummary', () => {
  it('reports every count with its label', () => {
    expect(buildSummary(5, 20, 2, 3, 4)).toBe(
      'Dogs published: 5. Photos downloaded: 20. Videos downloaded: 2. Warnings: 3. Textos en borrador: 4.',
    );
  });
});
