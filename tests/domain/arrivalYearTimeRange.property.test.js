// Property tests for arrival year parsing and year-based Time_Range bucketing.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseArrivalYear, MIN_ARRIVAL_YEAR } from '../../src/domain/arrivalYear.js';
import { computeTimeRange, TIME_RANGE_LABELS } from '../../src/domain/timeRange.js';

const RUNS = { numRuns: 200 };

/** Reference oracle for Property 17. */
function expectedRange(years) {
  if (years === 0) return '<1y';
  if (years <= 2) return '1-2y';
  if (years <= 5) return '3-5y';
  return '>5y';
}

const buildYearArb = fc.integer({ min: MIN_ARRIVAL_YEAR, max: 2200 });

describe('Feature: ppp-sense-sostre-website, Property 17: Year-based time range bucketing matches the defined boundaries', () => {
  // **Validates: Requirements 6.3, 6.4**
  const pairArb = buildYearArb.chain((buildYear) =>
    fc.integer({ min: MIN_ARRIVAL_YEAR, max: buildYear }).map((arrivalYear) => ({ buildYear, arrivalYear })),
  );

  it('maps years = buildYear - arrivalYear to exactly one of the four ranges per the boundaries', () => {
    fc.assert(
      fc.property(pairArb, ({ buildYear, arrivalYear }) => {
        const range = computeTimeRange(buildYear, arrivalYear);
        expect(range).toBe(expectedRange(buildYear - arrivalYear));
        expect(Object.keys(TIME_RANGE_LABELS)).toContain(range);
      }),
      RUNS,
    );
  });

  it('handles the exact boundaries 0, 1, 2, 3, 5 and 6 years', () => {
    const boundaries = [
      [0, '<1y'],
      [1, '1-2y'],
      [2, '1-2y'],
      [3, '3-5y'],
      [5, '3-5y'],
      [6, '>5y'],
    ];
    fc.assert(
      fc.property(fc.integer({ min: MIN_ARRIVAL_YEAR + 6, max: 2200 }), fc.constantFrom(...boundaries), (buildYear, [years, range]) => {
        expect(computeTimeRange(buildYear, buildYear - years)).toBe(range);
      }),
      RUNS,
    );
  });

  it('depends only on the difference of years (shift invariance)', () => {
    fc.assert(
      fc.property(pairArb, fc.integer({ min: -500, max: 500 }), ({ buildYear, arrivalYear }, shift) => {
        expect(computeTimeRange(buildYear + shift, arrivalYear + shift)).toBe(
          computeTimeRange(buildYear, arrivalYear),
        );
      }),
      RUNS,
    );
  });

  it('uses the defined Spanish labels', () => {
    expect(TIME_RANGE_LABELS).toEqual({
      '<1y': 'Menos de 1 año',
      '1-2y': '1-2 años',
      '3-5y': '3-5 años',
      '>5y': 'Más de 5 años',
    });
  });
});

describe('Feature: ppp-sense-sostre-website, Property 45: Arrival year is accepted only as a 4-digit year from 1990 to the Build_Year', () => {
  // **Validates: Requirements 3.4, 3.12**
  const isAccepted = (raw, buildYear) => {
    const t = raw.trim();
    if (!/^\d{4}$/.test(t)) return false;
    const y = Number(t);
    return y >= MIN_ARRIVAL_YEAR && y <= buildYear;
  };

  const whitespaceArb = fc.constantFrom('', ' ', '  ', '\t', '\n', ' \t ');
  const digitStringArb = fc
    .array(fc.constantFrom(...'0123456789'.split('')), { minLength: 0, maxLength: 6 })
    .map((cs) => cs.join(''));
  const noisyArb = fc.oneof(
    digitStringArb,
    fc.integer({ min: 0, max: 9999 }).map(String),
    fc.integer({ min: 1900, max: 2300 }).map(String),
    fc.integer({ min: 1900, max: 2300 }).map((y) => `${y}.0`),
    fc.integer({ min: 1900, max: 2300 }).map((y) => `+${y}`),
    fc.integer({ min: 1900, max: 2300 }).map((y) => `-${y}`),
    fc.integer({ min: 1900, max: 2300 }).map((y) => `03/${y}`),
    fc.integer({ min: 1900, max: 2300 }).map((y) => `${y}-03-01`),
    fc.integer({ min: 1900, max: 2300 }).map((y) => `${String(y).slice(0, 2)} ${String(y).slice(2)}`),
    fc.string({ maxLength: 8 }),
  );
  const rawArb = fc.tuple(whitespaceArb, noisyArb, whitespaceArb).map(([a, b, c]) => a + b + c);

  it('accepts iff trimmed input is 4 digits within [1990, buildYear], returning Number(trimmed)', () => {
    fc.assert(
      fc.property(rawArb, buildYearArb, (raw, buildYear) => {
        const result = parseArrivalYear(raw, buildYear);
        if (isAccepted(raw, buildYear)) {
          expect(result).toEqual({ valid: true, year: Number(raw.trim()) });
        } else {
          expect(result).toEqual({ valid: false });
        }
      }),
      RUNS,
    );
  });

  it('accepts 1990 and buildYear, rejects 1989 and buildYear + 1 (with surrounding whitespace)', () => {
    fc.assert(
      fc.property(buildYearArb, whitespaceArb, whitespaceArb, (buildYear, pre, post) => {
        expect(parseArrivalYear(`${pre}1990${post}`, buildYear)).toEqual({ valid: true, year: 1990 });
        expect(parseArrivalYear(`${pre}${buildYear}${post}`, buildYear)).toEqual({ valid: true, year: buildYear });
        expect(parseArrivalYear(`${pre}1989${post}`, buildYear)).toEqual({ valid: false });
        if (buildYear + 1 <= 9999) {
          expect(parseArrivalYear(`${pre}${buildYear + 1}${post}`, buildYear)).toEqual({ valid: false });
        }
      }),
      RUNS,
    );
  });

  it('rejects the empty string and non-string values', () => {
    fc.assert(
      fc.property(buildYearArb, whitespaceArb, (buildYear, ws) => {
        expect(parseArrivalYear(ws, buildYear)).toEqual({ valid: false });
        expect(parseArrivalYear(undefined, buildYear)).toEqual({ valid: false });
        expect(parseArrivalYear(2021, buildYear)).toEqual({ valid: false });
      }),
      RUNS,
    );
  });
});
