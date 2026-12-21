// Local data mode: build from a folder on disk instead of Google (private previews with real photos).
//   node src/index.js --local <dir>      or      LOCAL_DATA_DIR=<dir> node src/index.js
// Layout of <dir> (same names as in Drive):
//   dogs.json  or  dogs.csv          the Sheet rows (see readLocalSheet)
//   pictures/YYYYMM_<dog>/*          dog photos and videos (jpg, png, webp, mp4, webm, mov)
//   hero/*                           Front_Page photos (optional)
//   volunteers/*                     volunteer photos (optional; "voluntarios/" also accepted)
// Reuses the demo Drive adapter (paths confined to <dir>). Nothing is uploaded anywhere.

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createDemoDriveClient } from './demoAdapters.js';

/** Minimal RFC 4180 CSV parser: commas, double-quoted fields, "" escapes, CRLF/LF. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

/**
 * Sheet rows (header first) from dogs.json or dogs.csv. dogs.json may be an array of objects keyed by the
 * Sheet column names ({ "Nombre": "Pollito", "Sexo": "macho", ... }), an array of rows, or { "values": [...] }.
 * @param {string} dir
 * @returns {Promise<string[][]>}
 */
export async function readLocalSheet(dir) {
  const jsonPath = path.join(dir, 'dogs.json');
  const csvPath = path.join(dir, 'dogs.csv');
  if (existsSync(jsonPath)) {
    const data = JSON.parse(await readFile(jsonPath, 'utf8'));
    const list = Array.isArray(data) ? data : data?.values;
    if (!Array.isArray(list)) throw new Error('dogs.json: expected an array of rows or { "values": [...] }.');
    if (list.length === 0 || Array.isArray(list[0])) return list.map((r) => r.map((c) => (c == null ? '' : String(c))));
    const headers = [];
    for (const obj of list) for (const key of Object.keys(obj ?? {})) if (!headers.includes(key)) headers.push(key);
    return [headers, ...list.map((obj) => headers.map((h) => (obj?.[h] == null ? '' : String(obj[h]))))];
  }
  if (existsSync(csvPath)) return parseCsv(await readFile(csvPath, 'utf8'));
  throw new Error(`Local data: neither dogs.json nor dogs.csv found in ${dir}.`);
}

/**
 * Adapters and IDs for a local build.
 * @param {string} dir
 */
export function createLocalAdapters(dir) {
  const root = path.resolve(dir);
  if (!existsSync(root)) throw new Error(`Local data folder not found: ${root}`);
  const drive = createDemoDriveClient({ driveRoot: root });
  const volunteers = existsSync(path.join(root, 'volunteers')) ? 'volunteers' : 'voluntarios';
  // Optional folders: a missing hero/volunteers folder is an empty folder, not an error.
  const listFiles = async (folderId) => (existsSync(path.join(root, String(folderId))) ? drive.listFiles(folderId) : []);
  return {
    ids: { sheet: 'local-sheet', pictures: 'pictures', hero: 'hero', volunteers },
    sheetsClient: { readDogSheet: () => readLocalSheet(root) },
    driveClient: { ...drive, listFiles },
  };
}

/** Current period YYYYMM (UTC), the default for local builds. */
export function currentPeriod(date = new Date()) {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
