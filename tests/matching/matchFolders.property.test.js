// Feature: ppp-sense-sostre-website, Property 8: Folder-to-dog matching is invariant under case, accent and whitespace changes
// **Validates: Requirements 4.2, 4.4**
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { matchFoldersToDogs } from '../../src/matching/matchFolders.js';
import { parseDogFolderName } from '../../src/matching/periodFolders.js';

const RUNS = { numRuns: 200 };

// Accented forms per base letter (precomposed, so adding/removing accents is a real change).
const ACCENTS = {
  a: ['á', 'à', 'ä', 'â'],
  e: ['é', 'è', 'ë', 'ê'],
  i: ['í', 'ì', 'ï', 'î'],
  o: ['ó', 'ò', 'ö', 'ô'],
  u: ['ú', 'ù', 'ü', 'û'],
  n: ['ñ'],
  c: ['ç'],
};
const BASE_LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

// A name is modelled as words of base letters; its canonical key is the lowercase words joined by one space.
const baseWord = fc.array(fc.constantFrom(...BASE_LETTERS), { minLength: 1, maxLength: 8 }).map((a) => a.join(''));
const baseWords = fc.array(baseWord, { minLength: 1, maxLength: 3 });
const keyOf = (words) => words.join(' ');

// Renders one letter: random accent (if available) and random case.
const letterVariant = (ch) => {
  const forms = [ch, ...(ACCENTS[ch] ?? [])];
  return fc.tuple(fc.constantFrom(...forms), fc.boolean()).map(([f, upper]) => (upper ? f.toUpperCase() : f));
};
const wordVariant = (word) => fc.tuple(...word.split('').map(letterVariant)).map((cs) => cs.join(''));
const whitespace = (min) =>
  fc.array(fc.constantFrom(' ', '\t', '\u00a0'), { minLength: min, maxLength: 3 }).map((a) => a.join(''));

// Renders a full name: varied letters, 1-3 whitespace chars between words, optional leading/trailing whitespace.
const nameVariant = (words) =>
  fc
    .tuple(
      whitespace(0),
      fc.tuple(...words.map(wordVariant)),
      fc.array(whitespace(1), { minLength: words.length, maxLength: words.length }),
      whitespace(0),
    )
    .map(([lead, ws, seps, trail]) => lead + ws.map((w, i) => (i === 0 ? w : seps[i] + w)).join('') + trail);

const period = fc
  .tuple(fc.integer({ min: 2000, max: 2099 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}${String(m).padStart(2, '0')}`);

const makeFolder = (folderName, id) => {
  const parsed = parseDogFolderName(folderName);
  return { id, name: folderName, period: parsed.period, dogNamePart: parsed.dogNamePart };
};

describe('Property 8: folder-to-dog matching is invariant under case, accent and whitespace changes', () => {
  it('matches "202612_roïbos" with the Sheet value "Roïbos"', () => {
    const dogs = [{ id: 'roibos', name: 'Roïbos' }];
    const f = makeFolder('202612_roïbos', 'f1');
    const { matches, unmatchedFolders, warnings } = matchFoldersToDogs(dogs, [f]);
    expect(matches.get('roibos')).toBe(f);
    expect(unmatchedFolders).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('pairs a folder whose Dog_Name_Part is a case/accent/whitespace variant of the dog name', () => {
    const scenario = baseWords.chain((words) =>
      fc.record({
        words: fc.constant(words),
        sheetName: nameVariant(words),
        folderPart: nameVariant(words),
        period,
      }),
    );
    fc.assert(
      fc.property(scenario, ({ sheetName, folderPart, period: p }) => {
        const dogs = [{ id: 'dog-1', name: sheetName }];
        const f = makeFolder(`${p}_${folderPart}`, 'f1');
        // The parser keeps the variant intact; the prefix is not part of the compared text.
        expect(f.dogNamePart).toBe(folderPart);
        const { matches, unmatchedFolders, warnings } = matchFoldersToDogs(dogs, [f]);
        expect(matches.get('dog-1')).toBe(f);
        expect(unmatchedFolders).toEqual([]);
        expect(warnings).toEqual([]);
      }),
      RUNS,
    );
  });

  it('reports a folder with no corresponding dog as unmatched with an unmatched-folder warning naming it', () => {
    const scenario = fc
      .record({
        dogWords: fc.array(baseWords, { minLength: 0, maxLength: 4 }),
        folderWords: baseWords,
      })
      .filter(({ dogWords, folderWords }) => !dogWords.some((w) => keyOf(w) === keyOf(folderWords)))
      .chain(({ dogWords, folderWords }) =>
        fc.record({
          dogNames: dogWords.length ? fc.tuple(...dogWords.map(nameVariant)) : fc.constant([]),
          folderPart: nameVariant(folderWords),
          period,
        }),
      );
    fc.assert(
      fc.property(scenario, ({ dogNames, folderPart, period: p }) => {
        const dogs = dogNames.map((name, i) => ({ id: `dog-${i}`, name }));
        const folderName = `${p}_${folderPart}`;
        const f = makeFolder(folderName, 'f1');
        const { matches, unmatchedFolders, warnings } = matchFoldersToDogs(dogs, [f]);
        expect(matches.size).toBe(0);
        expect(unmatchedFolders).toEqual([f]);
        expect(warnings).toEqual([{ type: 'unmatched-folder', folderName }]);
      }),
      RUNS,
    );
  });
});
