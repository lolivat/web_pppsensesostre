// Period folder selection (design section 9, Requirements 1.4, 4.1, 4.17, 4.18). Pure module.

import { FolderNotFoundError } from '../errors.js';

const DOG_FOLDER_PATTERN = /^(\d{4})(0[1-9]|1[0-2])_(.+)$/su;

/**
 * Parses a Dog_Folder name `YYYYMM_<name>`.
 * @param {string} name
 * @returns {{ period: string, dogNamePart: string } | null}
 */
export function parseDogFolderName(name) {
  if (typeof name !== 'string') return null;
  const match = DOG_FOLDER_PATTERN.exec(name);
  if (!match) return null;
  return { period: `${match[1]}${match[2]}`, dogNamePart: match[3] };
}

/**
 * Keeps the folders of the requested Period as Dog_Folders.
 * Other periods are ignored silently; names not matching the pattern give an `invalid-folder-name` warning.
 * @param {Array<{ id?: string, name: string }>} folders
 * @param {string} period YYYYMM
 * @returns {{ dogFolders: Array<object>, warnings: Array<{ type: 'invalid-folder-name', folderName: string }> }}
 * @throws {FolderNotFoundError} when no Dog_Folder of the Period exists.
 */
export function selectPeriodFolders(folders, period) {
  const dogFolders = [];
  const warnings = [];
  for (const folder of Array.isArray(folders) ? folders : []) {
    const folderName = folder && typeof folder.name === 'string' ? folder.name : '';
    const parsed = parseDogFolderName(folderName);
    if (!parsed) {
      warnings.push({ type: 'invalid-folder-name', folderName });
    } else if (parsed.period === period) {
      dogFolders.push({ ...folder, period: parsed.period, dogNamePart: parsed.dogNamePart });
    }
  }
  if (dogFolders.length === 0) throw new FolderNotFoundError(period);
  return { dogFolders, warnings };
}
