import { describe, it, expect } from 'vitest';
import { matchFoldersToDogs } from '../../src/matching/matchFolders.js';

const folder = (name, dogNamePart, id = name) => ({ id, name, period: name.slice(0, 6), dogNamePart });

describe('matchFoldersToDogs', () => {
  it('matches "202612_roïbos" with the Sheet name "Roïbos"', () => {
    const dogs = [{ id: 'roibos', name: 'Roïbos' }];
    const f = folder('202612_roïbos', 'roïbos');
    const { matches, unmatchedFolders, warnings } = matchFoldersToDogs(dogs, [f]);
    expect(matches.get('roibos')).toBe(f);
    expect(unmatchedFolders).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('ignores case, accents and whitespace in the Dog_Name_Part', () => {
    const dogs = [{ id: 'luna negra', name: 'Luna Negra' }];
    const f = folder('202612_  LÚNA   negra ', '  LÚNA   negra ');
    expect(matchFoldersToDogs(dogs, [f]).matches.get('luna negra')).toBe(f);
  });

  it('never compares the YYYYMM_ prefix', () => {
    const dogs = [{ id: '202612_luna', name: '202612_luna' }];
    const f = folder('202612_luna', 'luna');
    const { matches, unmatchedFolders } = matchFoldersToDogs(dogs, [f]);
    expect(matches.size).toBe(0);
    expect(unmatchedFolders).toEqual([f]);
  });

  it('reports a folder with no matching dog as unmatched with a warning naming it', () => {
    const dogs = [{ id: 'toby', name: 'Toby' }];
    const f = folder('202612_rex', 'rex');
    const { matches, unmatchedFolders, warnings } = matchFoldersToDogs(dogs, [f]);
    expect(matches.size).toBe(0);
    expect(unmatchedFolders).toEqual([f]);
    expect(warnings).toEqual([{ type: 'unmatched-folder', folderName: '202612_rex' }]);
  });

  it('uses the first folder when two folders normalize to the same dog', () => {
    const dogs = [{ id: 'roibos', name: 'Roïbos' }];
    const first = folder('202612_roïbos', 'roïbos', 'a');
    const second = folder('202612_ROIBOS', 'ROIBOS', 'b');
    const { matches, unmatchedFolders, warnings } = matchFoldersToDogs(dogs, [first, second]);
    expect(matches.get('roibos')).toBe(first);
    expect(unmatchedFolders).toEqual([second]);
    expect(warnings).toEqual([{ type: 'unmatched-folder', folderName: '202612_ROIBOS' }]);
  });

  it('handles empty inputs', () => {
    expect(matchFoldersToDogs([], [])).toEqual({ matches: new Map(), unmatchedFolders: [], warnings: [] });
  });
});
