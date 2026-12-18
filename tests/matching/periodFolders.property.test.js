// Feature: ppp-sense-sostre-website, Property 2: Missing-period error always names the requested period
// Feature: ppp-sense-sostre-website, Property 44: Period folder selection keeps exactly the folders of the requested period
// **Validates: Requirements 1.4, 4.1, 4.17, 4.18**
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { selectPeriodFolders } from '../../src/matching/periodFolders.js';
import { FolderNotFoundError } from '../../src/errors.js';

const RUNS = { numRuns: 200 };
const ASCII_DIGITS = '0123456789';

// Independent oracle for `YYYYMM_<name>`: six ASCII digits with month 01..12, an underscore, non-empty rest.
function parseOracle(name) {
  if (typeof name !== 'string' || name.length < 8) return null;
  for (let i = 0; i < 6; i += 1) if (!ASCII_DIGITS.includes(name[i])) return null;
  const month = Number(name.slice(4, 6));
  if (month < 1 || month > 12 || name[6] !== '_') return null;
  return { period: name.slice(0, 6), dogNamePart: name.slice(7) };
}

const digit = fc.constantFrom(...ASCII_DIGITS.split(''));
const year = fc.array(digit, { minLength: 4, maxLength: 4 }).map((a) => a.join(''));
const validMonth = fc.integer({ min: 1, max: 12 }).map((m) => String(m).padStart(2, '0'));
const validPeriod = fc.tuple(year, validMonth).map(([y, m]) => y + m);

// Dog name parts with accents, spaces and further underscores.
const nameChar = fc.constantFrom(...'abcdefghijklmnopqrstuvwxyzàáèéíïòóúüçñÀÉÍÓÚÇÑ _-'.split(''));
const dogNamePart = fc.array(nameChar, { minLength: 1, maxLength: 15 }).map((a) => a.join(''));

const otherPeriod = (period) => validPeriod.filter((p) => p !== period);

// Names that do not match the pattern at all.
const invalidName = fc
  .oneof(
    fc.string({ maxLength: 20 }),
    fc.tuple(year, fc.constantFrom('00', '13', '20', '99'), dogNamePart).map(([y, m, n]) => `${y}${m}_${n}`),
    fc.tuple(validPeriod, dogNamePart).map(([p, n]) => `${p}${n.replace(/^_+/, '')}`),
    validPeriod.map((p) => `${p}_`),
    fc.tuple(validPeriod, dogNamePart).map(([p, n]) => `${p.slice(1)}_${n}`),
    dogNamePart,
  )
  .filter((name) => parseOracle(name) === null);

function listingArb(period, { includeRequested }) {
  const entry = fc.oneof(
    ...(includeRequested ? [dogNamePart.map((n) => ({ kind: 'match', name: `${period}_${n}` }))] : []),
    fc.tuple(otherPeriod(period), dogNamePart).map(([p, n]) => ({ kind: 'other', name: `${p}_${n}` })),
    invalidName.map((name) => ({ kind: 'invalid', name })),
  );
  return fc.array(entry, { maxLength: 15 }).map((entries) => entries.map((e, i) => ({ ...e, id: `id-${i}` })));
}

describe('Property 2: Missing-period error always names the requested period', () => {
  it('throws an error containing the period when no folder of the period exists', () => {
    fc.assert(
      fc.property(
        validPeriod.chain((period) => fc.tuple(fc.constant(period), listingArb(period, { includeRequested: false }))),
        ([period, entries]) => {
          const folders = entries.map(({ id, name }) => ({ id, name }));
          let thrown;
          try {
            selectPeriodFolders(folders, period);
          } catch (err) {
            thrown = err;
          }
          expect(thrown).toBeInstanceOf(FolderNotFoundError);
          expect(thrown.message).toContain(period);
        },
      ),
      RUNS,
    );
  });

  it('does not throw when at least one folder of the period exists', () => {
    fc.assert(
      fc.property(
        validPeriod.chain((period) =>
          fc.tuple(
            fc.constant(period),
            listingArb(period, { includeRequested: true }),
            dogNamePart,
            fc.nat(),
          ),
        ),
        ([period, entries, n, pos]) => {
          const folders = entries.map(({ id, name }) => ({ id, name }));
          folders.splice(pos % (folders.length + 1), 0, { id: 'forced', name: `${period}_${n}` });
          expect(() => selectPeriodFolders(folders, period)).not.toThrow();
        },
      ),
      RUNS,
    );
  });
});

describe('Property 44: Period folder selection keeps exactly the folders of the requested period', () => {
  it('returns exactly the matching folders of the period and one warning per non-matching name', () => {
    fc.assert(
      fc.property(
        validPeriod.chain((period) => fc.tuple(fc.constant(period), listingArb(period, { includeRequested: true }))),
        ([period, entries]) => {
          const folders = entries.map(({ id, name }) => ({ id, name }));
          const expectedDogs = folders
            .map((f) => ({ f, parsed: parseOracle(f.name) }))
            .filter(({ parsed }) => parsed && parsed.period === period)
            .map(({ f, parsed }) => ({ id: f.id, name: f.name, period, dogNamePart: parsed.dogNamePart }));
          const expectedWarnings = folders
            .filter((f) => parseOracle(f.name) === null)
            .map((f) => ({ type: 'invalid-folder-name', folderName: f.name }));

          if (expectedDogs.length === 0) {
            expect(() => selectPeriodFolders(folders, period)).toThrow(FolderNotFoundError);
            return;
          }
          const { dogFolders, warnings } = selectPeriodFolders(folders, period);
          expect(dogFolders).toEqual(expectedDogs);
          expect(warnings).toEqual(expectedWarnings);
          // Matching folders of other periods never produce a warning.
          const otherNames = new Set(entries.filter((e) => e.kind === 'other').map((e) => e.name));
          expect(warnings.some((w) => otherNames.has(w.folderName))).toBe(false);
        },
      ),
      RUNS,
    );
  });
});
