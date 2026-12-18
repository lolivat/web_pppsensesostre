// Task 5.16: photo pipeline skipped files and warnings.
// Validates: Requirements 4.5, 4.8, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14, 4.15, 20.15, 20.16, 20.17
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { FOLDER_MIME_TYPE } from '../../src/domain/media.js';
import { buildDogMedia } from '../../src/images/photoPipeline.js';
import { renderDogCard } from '../../src/render/renderSections.js';
import { HEIC_HINT, MOV_HINT, formatWarning } from '../../src/report/warnings.js';

const dirs = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function tempOutDir() {
  const dir = await mkdtemp(path.join(tmpdir(), 'photos-skipped-'));
  dirs.push(dir);
  return dir;
}

function base(width, height) {
  return sharp({ create: { width, height, channels: 3, background: { r: 30, g: 120, b: 200 } } });
}

const OUTPUT_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*-[1-9][0-9]*-[1-9][0-9]*\.jpg$/;

/** Mock Drive client that records every download. */
function mockDrive({ folders, looseFiles = [], listings, contents }) {
  const downloads = [];
  return {
    downloads,
    async listPicturesEntries() {
      return { folders, looseFiles };
    },
    async listFiles(folderId) {
      return listings[folderId] ?? [];
    },
    async downloadFile(id) {
      downloads.push(id);
      if (!(id in contents)) throw new Error(`unexpected download ${id}`);
      return contents[id];
    },
  };
}

async function listImages(outDir) {
  try {
    return (await readdir(path.join(outDir, 'images'))).sort();
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

describe('buildDogMedia: skipped files and warnings', () => {
  it('publishes only valid images; every other entry warns once and metadata rejects are never downloaded', async () => {
    const outDir = await tempOutDir();
    const jpg = await base(500, 400).jpeg().toBuffer();
    const contents = {
      jpg,
      png: await base(300, 200).png().toBuffer(),
      webp: await base(200, 100).webp().toBuffer(),
      disguised: Buffer.from('just some plain text, not a picture'),
      truncated: jpg.subarray(0, Math.floor(jpg.length / 3)),
    };
    const folderName = '202612_luna';
    const files = [
      { id: 'jpg', name: '../../../etc/passwd.jpg', mimeType: 'image/jpeg' },
      { id: 'png', name: '<script>alert(1)</script>.png', mimeType: 'image/png' },
      { id: 'webp', name: 'C:\\Windows\\evil name.webp', mimeType: 'image/webp' },
      { id: 'pdf', name: 'contrato.pdf', mimeType: 'application/pdf' },
      { id: 'docx', name: 'ficha.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
      { id: 'txt', name: 'notas.txt', mimeType: 'text/plain' },
      { id: 'zip', name: 'fotos.zip', mimeType: 'application/zip' },
      { id: 'exe', name: 'setup.exe', mimeType: 'application/x-msdownload' },
      { id: 'svg', name: 'dibujo.svg', mimeType: 'image/svg+xml' },
      { id: 'html', name: 'pagina.html', mimeType: 'text/html' },
      { id: 'heic', name: 'IMG_0001.heic', mimeType: 'image/heic' },
      { id: 'mov', name: 'IMG_0002.mov', mimeType: 'video/quicktime' },
      { id: 'fakejpg', name: 'factura.jpg', mimeType: 'application/pdf' },
      { id: 'disguised', name: 'texto.png', mimeType: 'image/png' },
      { id: 'truncated', name: 'roto.jpg', mimeType: 'image/jpeg' },
      { id: 'sub', name: 'subcarpeta', mimeType: FOLDER_MIME_TYPE },
    ];
    const drive = mockDrive({
      folders: [{ id: 'f1', name: folderName, mimeType: FOLDER_MIME_TYPE }],
      listings: { f1: files },
      contents,
    });

    const { dogs, warnings } = await buildDogMedia({
      dogs: [{ id: 'luna', name: 'Luna' }],
      picturesFolderId: 'pics',
      period: '202612',
      driveClient: drive,
      outDir,
    });

    // Only the three valid images are published, under generated names.
    const photos = dogs[0].photos;
    expect(photos.map((p) => [p.width, p.height])).toEqual([
      [500, 400],
      [300, 200],
      [200, 100],
    ]);
    const written = await listImages(outDir);
    for (const name of written) expect(name).toMatch(OUTPUT_NAME);
    expect(written.every((n) => n.startsWith('luna-'))).toBe(true);
    expect(new Set(written.map((n) => n.split('-')[1]))).toEqual(new Set(['1', '2', '3']));
    for (const p of photos) for (const v of p.variants) expect(written).toContain(path.posix.basename(v.path));

    // Downloads: valid images plus corrupt/disguised (metadata looks valid); nothing rejected by metadata.
    expect([...drive.downloads].sort()).toEqual(['disguised', 'jpg', 'png', 'truncated', 'webp']);

    // Exactly one warning per non-published entry, each naming the dog folder and the file name.
    const rejected = files.filter((f) => !['jpg', 'png', 'webp'].includes(f.id));
    expect(warnings).toHaveLength(rejected.length);
    for (const file of rejected) {
      const own = warnings.filter((w) => (w.fileName ?? w.folderName) === file.name);
      expect(own, file.name).toHaveLength(1);
      expect(own[0].dogName).toBe(folderName);
      const message = formatWarning(own[0]);
      expect(message).toContain(folderName);
      expect(message).toContain(file.name);
    }

    const byName = (name) => warnings.find((w) => (w.fileName ?? w.folderName) === name);
    expect(byName('roto.jpg')).toEqual({ type: 'corrupt-image', dogName: folderName, fileName: 'roto.jpg' });
    expect(byName('texto.png')).toEqual({ type: 'corrupt-image', dogName: folderName, fileName: 'texto.png' });
    expect(byName('subcarpeta')).toMatchObject({ type: 'nested-folder' });
    expect(byName('factura.jpg')).toMatchObject({ type: 'skipped-file' });
    for (const name of ['contrato.pdf', 'ficha.docx', 'notas.txt', 'fotos.zip', 'setup.exe', 'dibujo.svg', 'pagina.html']) {
      expect(byName(name)).toMatchObject({ type: 'skipped-file' });
    }

    const heic = formatWarning(byName('IMG_0001.heic'));
    expect(heic).toContain(HEIC_HINT);
    expect(heic).toMatch(/no soportado/);
    expect(heic).toMatch(/JPEG/);
    expect(heic).toContain('Formatos');
    expect(heic).toContain('Más compatible');
    const mov = formatWarning(byName('IMG_0002.mov'));
    expect(mov).toContain(MOV_HINT);
    expect(mov).toMatch(/MP4/);
    expect(mov).toContain('Más compatible');
    expect(mov).toContain('H.264');

    // No video was published either.
    expect(dogs[0].videos).toEqual([]);
  });

  it('ignores loose files without downloading them and gives no-photos plus the placeholder to an all-skipped folder', async () => {
    const outDir = await tempOutDir();
    const drive = mockDrive({
      folders: [{ id: 'f1', name: '202612_toby', mimeType: FOLDER_MIME_TYPE }],
      looseFiles: [{ id: 'loose', name: '../suelta.jpg', mimeType: 'image/jpeg' }],
      listings: {
        f1: [
          { id: 'heic', name: 'IMG_1.heic', mimeType: 'image/heic' },
          { id: 'pdf', name: 'doc.pdf', mimeType: 'application/pdf' },
        ],
      },
      contents: {},
    });

    const { dogs, warnings } = await buildDogMedia({
      dogs: [{ id: 'toby', name: 'Toby', sex: 'Macho', size: 'Mediano', timeRange: 'menos-1' }],
      picturesFolderId: 'pics',
      period: '202612',
      driveClient: drive,
      outDir,
    });

    expect(drive.downloads).toEqual([]);
    expect(warnings).toContainEqual({ type: 'loose-file', fileName: '../suelta.jpg' });
    expect(warnings.filter((w) => w.type === 'loose-file')).toHaveLength(1);
    expect(warnings).toContainEqual({ type: 'no-photos', dogName: 'Toby' });
    expect(warnings.filter((w) => w.type === 'skipped-file')).toHaveLength(2);
    expect(dogs[0].photos).toEqual([]);
    expect(await listImages(outDir)).toEqual([]);

    const card = renderDogCard(dogs[0]);
    expect(card).toContain('assets/placeholder-dog.svg');
  });
});
