import { describe, it, expect } from 'vitest';
import { validatePeriod, assertValidPeriod } from '../src/validation/period.js';
import { ValidationError } from '../src/errors.js';

describe('validatePeriod', () => {
  it('accepts YYYYMM with month 01-12', () => {
    for (const p of ['202612', '202601', '199910', '000012']) {
      expect(validatePeriod(p)).toEqual({ valid: true });
    }
  });

  it('rejects wrong shapes and out-of-range months, stating YYYYMM', () => {
    const bad = ['202600', '202613', '20261', '2026120', '2026-12', ' 202612', '202612\n', 'abcdef', '', '２０２６１２'];
    for (const p of bad) {
      const r = validatePeriod(p);
      expect(r.valid, p).toBe(false);
      expect(r.reason).toContain('YYYYMM');
    }
  });

  it('rejects non-string input', () => {
    for (const p of [undefined, null, 202612, {}]) {
      expect(validatePeriod(p).valid).toBe(false);
    }
  });
});

describe('assertValidPeriod', () => {
  it('returns a valid period', () => {
    expect(assertValidPeriod('202612')).toBe('202612');
  });

  it('throws ValidationError naming the expected pattern', () => {
    expect(() => assertValidPeriod('202613')).toThrow(ValidationError);
    expect(() => assertValidPeriod('2026')).toThrow(/YYYYMM/);
  });
});
