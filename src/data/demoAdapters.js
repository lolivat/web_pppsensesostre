// Demo adapters: stand-ins for the Google Sheets and Drive clients that read local fixtures
// (`demo/`), so `npm run build:demo` and the end-to-end test need no credentials.
// They implement the same methods the build uses: readDogSheet, listFiles, listPicturesEntries, downloadFile.
// Folder and file IDs are paths relative to the demo Drive root; paths outside it are rejected.

import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOLDER_MIME_TYPE } from '../domain/media.js';

export const DEMO_ROOT = fileURLToPath(new URL('../../demo/', import.meta.url));
export const DEMO_PERIOD = '202612';
/** Folder "IDs" used in demo mode (paths relative to demo/drive). */
export const DEMO_IDS = Object.freeze({
  sheet: 'demo-sheet',
  pictures: 'pictures',
  hero: 'hero',
  volunteers: 'voluntarios',
});

const MIME_BY_EXTENSION = Object.freeze({
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
});

function mimeTypeOf(name) {
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';
  return MIME_BY_EXTENSION[ext] ?? 'application/octet-stream';
}

/**
 * @param {{ sheetPath?: string }} [options]
 * @returns {{ readDogSheet: () => Promise<string[][]> }}
 */
export function createDemoSheetsClient({ sheetPath = path.join(DEMO_ROOT, 'sheet.json') } = {}) {
  return {
    async readDogSheet() {
      const data = JSON.parse(await readFile(sheetPath, 'utf8'));
      return data.values;
    },
  };
}

/**
 * @param {{ driveRoot?: string }} [options]
 */
export function createDemoDriveClient({ driveRoot = path.join(DEMO_ROOT, 'drive') } = {}) {
  const root = path.resolve(driveRoot);

  function resolveId(id) {
    const target = path.resolve(root, String(id));
    const rel = path.relative(root, target);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Demo Drive ID escapes the demo folder.');
    return target;
  }

  async function listFiles(folderId) {
    const dir = resolveId(folderId);
    const entries = await readdir(dir, { withFileTypes: true });
    const result = [];
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const id = path.posix.join(String(folderId), entry.name);
      if (entry.isDirectory()) {
        result.push({ id, name: entry.name, mimeType: FOLDER_MIME_TYPE, size: undefined });
      } else if (entry.isFile()) {
        const { size } = await stat(path.join(dir, entry.name));
        result.push({ id, name: entry.name, mimeType: mimeTypeOf(entry.name), size });
      }
    }
    return result.sort((a, b) => a.name.localeCompare(b.name));
  }

  async function listPicturesEntries(picturesFolderId) {
    const entries = await listFiles(picturesFolderId);
    return {
      folders: entries.filter((e) => e.mimeType === FOLDER_MIME_TYPE),
      looseFiles: entries.filter((e) => e.mimeType !== FOLDER_MIME_TYPE),
    };
  }

  async function downloadFile(fileId) {
    return readFile(resolveId(fileId));
  }

  return { listFiles, listPicturesEntries, downloadFile };
}
