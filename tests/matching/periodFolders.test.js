import { describe, it, expect } from 'vitest';
import { parseDogFolderName, selectPeriodFolders } from '../../src/matching/periodFolders.js';
import { FolderNotFoundError } from '../../src/errors.js';

describe('parseDogFolderName', () => {
  it('parses period and the text after the first underscore, accents allowed', () => {
    expect(parseDogFolderName('202612_roïbos')).toEqual({ period: '202612', dogNamePart: 'roïbos' });
    expect(parseDogFolderName('202601_luna_negra')).toEqual({ period: '202601', dogNamePart: 'luna_negra' });
  });

  it('returns null for names outside the pattern', () => {
    for (const name of ['202613_luna', '202600_luna', '202612_', '202612luna', '20261_luna', 'luna', '']) {
      expect(parseDogFolderName(name)).toBeNull();
    }
    expect(parseDogFolderName(undefined)).toBeNull();
  });
});

describe('selectPeriodFolders (latest folder per dog, owner decision D1)', () => {
  it('keeps each dog\'s latest folder up to the period, ignores later ones and warns on invalid names', () => {
    const { dogFolders, warnings } = selectPeriodFolders(
      [
        { id: '1', name: '202612_roïbos' },
        { id: '2', name: '202611_luna' },
        { id: '3', name: '202610_Luna' },
        { id: '4', name: '202701_rex' },
        { id: '5', name: 'fotos varias' },
      ],
      '202612',
    );
    expect(dogFolders).toEqual([
      { id: '1', name: '202612_roïbos', period: '202612', dogNamePart: 'roïbos' },
      { id: '2', name: '202611_luna', period: '202611', dogNamePart: 'luna' },
    ]);
    expect(warnings).toEqual([{ type: 'invalid-folder-name', folderName: 'fotos varias' }]);
  });

  it('matches the same dog ignoring case and accents and keeps the newest', () => {
    const { dogFolders } = selectPeriodFolders(
      [
        { id: 'a', name: '202605_Roibos' },
        { id: 'b', name: '202609_roïbos' },
        { id: 'c', name: '202601_ROÏBOS' },
      ],
      '202612',
    );
    expect(dogFolders.map((f) => f.id)).toEqual(['b']);
  });

  it('works when the period itself has no folder', () => {
    const { dogFolders } = selectPeriodFolders([{ id: '2', name: '202611_luna' }], '202612');
    expect(dogFolders.map((f) => f.id)).toEqual(['2']);
  });

  it('throws FolderNotFoundError naming the period when no folder of the period or earlier exists', () => {
    const run = () => selectPeriodFolders([{ id: '2', name: '202701_luna' }], '202612');
    expect(run).toThrow(FolderNotFoundError);
    expect(run).toThrow(/202612/);
    expect(() => selectPeriodFolders([], '202612')).toThrow(FolderNotFoundError);
  });
});
