import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { FOLDER_MIME_TYPE } from '../../src/domain/media.js';
import { buildDogMedia } from '../../src/images/photoPipeline.js';

const dirs = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function png(width, height) {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 40, b: 40 } } }).png().toBuffer();
}

describe('buildDogMedia (smoke)', () => {
  it('publishes only valid images under generated names and keeps every dog', async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), 'photos-'));
    dirs.push(outDir);
    const contents = {
      a: await png(900, 600),
      bad: Buffer.from('not an image'),
    };
    const downloads = [];
    const driveClient = {
      async listPicturesEntries() {
        return {
          folders: [
            { id: 'f1', name: '202612_roïbos', mimeType: FOLDER_MIME_TYPE },
            { id: 'f2', name: '202612_nadie', mimeType: FOLDER_MIME_TYPE },
            { id: 'f3', name: '202611_luna', mimeType: FOLDER_MIME_TYPE },
          ],
          looseFiles: [{ id: 'l1', name: 'suelta.jpg', mimeType: 'image/jpeg' }],
        };
      },
      async listFiles(folderId) {
        if (folderId !== 'f1') return [];
        return [
          { id: 'a', name: '../../evil.png', mimeType: 'image/png' },
          { id: 'bad', name: 'roto.jpg', mimeType: 'image/jpeg' },
          { id: 'h', name: 'foto.heic', mimeType: 'image/heic' },
        ];
      },
      async downloadFile(id) {
        downloads.push(id);
        return contents[id];
      },
    };
    const dogs = [
      { id: 'roibos', name: 'Roïbos' },
      { id: 'luna', name: 'Luna' },
    ];

    const { dogs: out, warnings } = await buildDogMedia({
      dogs,
      picturesFolderId: 'pics',
      period: '202612',
      driveClient,
      outDir,
    });

    expect(out.map((d) => d.name)).toEqual(['Roïbos', 'Luna']);
    expect(out[0].slug).toBe('roibos');
    expect(out[0].photos).toHaveLength(1);
    expect(out[0].photos[0]).toMatchObject({ path: 'images/roibos-1-900.jpg', width: 900, height: 600 });
    expect(out[0].photos[0].variants.map((v) => v.width)).toEqual([400, 800, 900]);
    expect(out[1].photos).toEqual([]);
    expect(downloads).toEqual(['a', 'bad']);
    expect((await readdir(path.join(outDir, 'images'))).sort()).toEqual([
      'roibos-1-400.jpg',
      'roibos-1-800.jpg',
      'roibos-1-900.jpg',
    ]);

    const types = warnings.map((w) => w.type).sort();
    expect(types).toEqual(['corrupt-image', 'loose-file', 'no-photos', 'skipped-file', 'unmatched-folder']);
    expect(warnings).toContainEqual({ type: 'no-photos', dogName: 'Luna' });
    expect(warnings).toContainEqual({ type: 'corrupt-image', dogName: '202612_roïbos', fileName: 'roto.jpg' });
    expect(warnings).toContainEqual({ type: 'unmatched-folder', folderName: '202612_nadie' });
    expect(warnings).toContainEqual({ type: 'loose-file', fileName: 'suelta.jpg' });
  });
});
