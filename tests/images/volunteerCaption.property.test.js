// Feature: ppp-sense-sostre-website, Property 46: Volunteer captions derive from the file name and never leak into paths
// **Validates: Requirements 8.8, 8.11, 20.22, 24.4, 24.5, 24.6**
// The rendering half of Property 46 (escaped <figcaption> and alt) is asserted in task 8.14.

import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import fc from 'fast-check';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { looksLikeHumanName, processSitePhotos, volunteerCaption } from '../../src/images/sitePhotos.js';
import { normalizeName } from '../../src/matching/normalizeName.js';

// Characters chosen to stress the caption rule and path safety.
const CHAR_POOL = [
  'a', 'B', 'z', '1', '.', '.', '_', '_', ' ', ' ', '\t',
  'á', 'É', 'ñ', 'ü', 'ç', 'A\u0301', '<', '>', '"', "'", '&', '/', '\\', '-',
];
const charArb = fc.constantFrom(...CHAR_POOL);
const baseArb = fc.array(charArb, { minLength: 0, maxLength: 16 }).map((cs) => cs.join(''));
const extArb = fc.constantFrom('jpg', 'jpeg', 'JPG', 'png', 'txt', '');

// Any file name: optional leading underscore, base, optional extension.
const fileNameArb = fc
  .tuple(fc.boolean(), baseArb, extArb)
  .map(([lead, base, ext]) => `${lead ? '_' : ''}${base}${ext ? `.${ext}` : ''}`);

// Independent oracle for the caption rule.
function expectedCaption(name) {
  if (name.startsWith('_')) return '';
  const dot = name.lastIndexOf('.');
  const base = dot >= 0 ? name.slice(0, dot) : name;
  const caption = base.split('_').join(' ').split(/\s+/).filter(Boolean).join(' ');
  return looksLikeHumanName(caption) ? caption : '';
}

describe('Property 46: volunteerCaption', () => {
  it('follows the caption rule and never contains "_"', () => {
    fc.assert(
      fc.property(fileNameArb, (name) => {
        const caption = volunteerCaption(name);
        expect(caption).toBe(expectedCaption(name));
        expect(caption).not.toContain('_');
        expect(caption).toBe(caption.trim());
        expect(caption).not.toMatch(/\s{2,}/);
        if (name.startsWith('_')) expect(caption).toBe('');
      }),
      { numRuns: 500 },
    );
  });
});

describe('volunteerCaption: only human-looking names become captions (owner data 2026-12)', () => {
  it('keeps names', () => {
    expect(volunteerCaption('Marta.jpg')).toBe('Marta');
    expect(volunteerCaption('Marta_y_Pau.jpeg')).toBe('Marta y Pau');
    expect(volunteerCaption('José Luis.png')).toBe('José Luis');
  });

  it('drops camera, phone and UUID file names', () => {
    for (const name of [
      'IMG_0815.jpeg',
      'IMG_ABCD.jpeg',
      '31A78667-A710-440D-AF92-397DD1EC032E_1_105_c.jpeg',
      'PXL_20260815_101010.jpg',
      'DSC0001.JPG',
      'dscf_foto.jpg',
      'WhatsApp Image 2026-08-01.jpeg',
      'Marta2.jpg',
      'foto.jpg',
      'a<b>.jpg',
    ]) {
      expect(volunteerCaption(name), name).toBe('');
    }
  });

  it('looksLikeHumanName rejects digits and generated prefixes', () => {
    expect(looksLikeHumanName('Pau')).toBe(true);
    expect(looksLikeHumanName('IMG')).toBe(false);
    expect(looksLikeHumanName('Ana 2')).toBe(false);
    expect(looksLikeHumanName('')).toBe(false);
  });
});

describe('Property 46: processSitePhotos (voluntario)', () => {
  let tinyJpeg;
  beforeAll(async () => {
    tinyJpeg = await sharp({ create: { width: 8, height: 6, channels: 3, background: { r: 200, g: 100, b: 50 } } })
      .jpeg()
      .toBuffer();
  });

  // Image names: non-empty base so the extension is recognised, with a .jpg/.jpeg extension.
  const imageNameArb = fc
    .tuple(fc.boolean(), fc.array(charArb, { minLength: 1, maxLength: 12 }).map((cs) => cs.join('')), fc.constantFrom('jpg', 'jpeg'))
    .map(([lead, base, ext]) => `${lead ? '_' : ''}${base}.${ext}`);

  it('orders photos by normalized name, captions from the name, paths from prefix and sequence only', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(imageNameArb, { minLength: 1, maxLength: 5 }), async (names) => {
        const files = names.map((name, i) => ({ id: `id${i}`, name, mimeType: 'image/jpeg', size: tinyJpeg.length }));
        const byId = new Map(files.map((f) => [f.id, f]));
        const downloaded = [];
        const driveClient = {
          listFiles: async () => files.map((f) => ({ ...f })),
          downloadFile: async (id) => {
            downloaded.push(id);
            return tinyJpeg;
          },
        };
        const outDir = await mkdtemp(path.join(os.tmpdir(), 'p46-'));
        try {
          const { photos, warnings } = await processSitePhotos({ folderId: 'vol', prefix: 'voluntario', driveClient, outDir });
          expect(warnings).toEqual([]);
          expect(photos).toHaveLength(files.length);

          // Ordering: normalized name, then raw name, then id.
          const expectedOrder = [...files]
            .sort((a, b) => {
              const na = normalizeName(a.name);
              const nb = normalizeName(b.name);
              if (na !== nb) return na < nb ? -1 : 1;
              if (a.name !== b.name) return a.name < b.name ? -1 : 1;
              return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
            })
            .map((f) => f.id);
          expect(downloaded).toEqual(expectedOrder);

          const expectedNames = new Set();
          photos.forEach((photo, i) => {
            const file = byId.get(downloaded[i]);
            expect(photo.caption).toBe(expectedCaption(file.name));
            for (const p of [photo.path, ...photo.variants.map((v) => v.path)]) {
              expect(p).toMatch(new RegExp(`^images/voluntario-${i + 1}-\\d+\\.jpg$`));
            }
            for (const v of photo.variants) expectedNames.add(v.path.slice('images/'.length));
          });

          // Files on disk come only from prefix and sequence number.
          const written = await readdir(path.join(outDir, 'images'));
          expect(new Set(written)).toEqual(expectedNames);
          expect(await readdir(outDir)).toEqual(['images']);
        } finally {
          await rm(outDir, { recursive: true, force: true });
        }
      }),
      { numRuns: 100 },
    );
  }, 120000);
});
