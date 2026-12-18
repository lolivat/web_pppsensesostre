import { describe, it, expect } from 'vitest';
import { computeTimeRange, TIME_RANGE_LABELS } from '../../src/domain/timeRange.js';

describe('computeTimeRange', () => {
  it.each([
    [0, '<1y'],
    [1, '1-2y'],
    [2, '1-2y'],
    [3, '3-5y'],
    [5, '3-5y'],
    [6, '>5y'],
    [36, '>5y'],
  ])('years=%i -> %s', (years, expected) => {
    expect(computeTimeRange(2026, 2026 - years)).toBe(expected);
  });

  it('rejects an arrival year after the build year', () => {
    expect(() => computeTimeRange(2026, 2027)).toThrow(RangeError);
  });

  it('has the Spanish labels for the four ranges', () => {
    expect(TIME_RANGE_LABELS).toEqual({
      '<1y': 'Menos de 1 año',
      '1-2y': '1-2 años',
      '3-5y': '3-5 años',
      '>5y': 'Más de 5 años',
    });
  });
});
