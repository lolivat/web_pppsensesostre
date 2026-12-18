import { describe, it, expect } from 'vitest';
import { parseArrivalYear } from '../../src/domain/arrivalYear.js';

describe('parseArrivalYear', () => {
  const buildYear = 2026;

  it('accepts a 4-digit year in range, trimming whitespace', () => {
    expect(parseArrivalYear('2021', buildYear)).toEqual({ valid: true, year: 2021 });
    expect(parseArrivalYear('  2021 ', buildYear)).toEqual({ valid: true, year: 2021 });
  });

  it('accepts the boundaries 1990 and buildYear', () => {
    expect(parseArrivalYear('1990', buildYear)).toEqual({ valid: true, year: 1990 });
    expect(parseArrivalYear('2026', buildYear)).toEqual({ valid: true, year: 2026 });
  });

  it.each(['1989', '2027', '', '   ', '21', '2021.0', '03/2021', '2021-03-01', '+2021', '-2021', '20 21', '02021', 'abcd'])(
    'rejects %j',
    (raw) => {
      expect(parseArrivalYear(raw, buildYear)).toEqual({ valid: false });
    },
  );

  it('rejects non-string values', () => {
    expect(parseArrivalYear(undefined, buildYear)).toEqual({ valid: false });
    expect(parseArrivalYear(null, buildYear)).toEqual({ valid: false });
  });
});
