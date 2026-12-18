// Folder-to-dog matcher (design section 9, Requirements 4.2, 4.4). Pure module.

import { normalizeName } from './normalizeName.js';

/**
 * Pairs each Dog_Folder with the dog whose name equals its Dog_Name_Part, ignoring case,
 * accents and whitespace. Only `dogNamePart` is compared; the `YYYYMM_` prefix never is.
 *
 * - The matches map is keyed by `dog.id` and holds the matched folder object unchanged.
 * - A folder whose Dog_Name_Part matches no dog goes to `unmatchedFolders` with an
 *   `unmatched-folder` warning naming the folder.
 * - When several folders normalize to the same dog, the first one (input order) is used and
 *   the others are reported as unmatched, so each dog gets at most one folder.
 * - When several dogs share the same normalized name, the first dog (input order) receives the folder.
 *
 * @param {Array<{ id: string, name: string }>} dogs
 * @param {Array<{ id?: string, name: string, dogNamePart: string }>} dogFolders
 * @returns {{
 *   matches: Map<string, object>,
 *   unmatchedFolders: Array<object>,
 *   warnings: Array<{ type: 'unmatched-folder', folderName: string }>
 * }}
 */
export function matchFoldersToDogs(dogs, dogFolders) {
  const dogByKey = new Map();
  for (const dog of Array.isArray(dogs) ? dogs : []) {
    if (!dog) continue;
    const key = normalizeName(dog.name);
    if (key !== '' && !dogByKey.has(key)) dogByKey.set(key, dog);
  }

  const matches = new Map();
  const unmatchedFolders = [];
  const warnings = [];
  for (const folder of Array.isArray(dogFolders) ? dogFolders : []) {
    if (!folder) continue;
    const dog = dogByKey.get(normalizeName(folder.dogNamePart));
    if (dog && !matches.has(dog.id)) {
      matches.set(dog.id, folder);
    } else {
      unmatchedFolders.push(folder);
      warnings.push({ type: 'unmatched-folder', folderName: String(folder.name ?? '') });
    }
  }
  return { matches, unmatchedFolders, warnings };
}
