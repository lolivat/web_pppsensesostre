// Period folder selection (design section 9, Requirements 1.4, 4.1, 4.17, 4.18). Pure module.

import { FolderNotFoundError } from '../errors.js';
import { normalizeName } from './normalizeName.js';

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
 * Picks, for every dog, its most recent Dog_Folder whose period is <= the requested Period
 * (owner decision D1: every dog is listed and keeps its latest photos, even from earlier months).
 * Dogs are told apart by the normalized name part (case and accents ignored).
 * Later periods and older folders of the same dog are ignored silently; names not matching the
 * pattern give an `invalid-folder-name` warning.
 * @param {Array<{ id?: string, name: string }>} folders
 * @param {string} period YYYYMM
 * @returns {{ dogFolders: Array<object>, warnings: Array<{ type: 'invalid-folder-name', folderName: string }> }}
 * @throws {FolderNotFoundError} when no Dog_Folder of the Period or earlier exists.
 */
export function selectPeriodFolders(folders, period) {
  const latest = new Map();
  const warnings = [];
  for (const folder of Array.isArray(folders) ? folders : []) {
    const folderName = folder && typeof folder.name === 'string' ? folder.name : '';
    const parsed = parseDogFolderName(folderName);
    if (!parsed) {
      warnings.push({ type: 'invalid-folder-name', folderName });
      continue;
    }
    if (parsed.period > period) continue;
    const key = normalizeName(parsed.dogNamePart);
    const current = latest.get(key);
    if (!current || parsed.period > current.period) {
      latest.set(key, { ...folder, period: parsed.period, dogNamePart: parsed.dogNamePart });
    }
  }
  const dogFolders = [...latest.values()];
  if (dogFolders.length === 0) {
    throw new FolderNotFoundError(
      period,
      `No dog folder found for period ${period} or earlier in the pictures folder (expected folders named YYYYMM_<name>, e.g. ${period}_luna).`,
    );
  }
  return { dogFolders, warnings };
}
