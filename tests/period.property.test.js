// Feature: ppp-sense-sostre-website, Property 1: Period validation accepts only a 4-digit year followed by a valid month
// **Validates: Requirements 1.3**
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { validatePeriod, assertValidPeriod } from '../src/validation/period.js';
import { ValidationError } from '../src/errors.js';

const RUNS = { numRuns: 200 };
const ASCII_DIGITS = '0123456789';

// Independent oracle: exactly six ASCII digits, last two forming 01..12.
function isValidPeriodOracle(s) {
  if (typeof s !== 'string' || s.length !== 6) return false;
  for (const ch of s) if (!ASCII_DIGITS.includes(ch)) return false;
  const month = (s.charCodeAt(4) - 48) * 10 + (s.charCodeAt(5) - 48);
  return month >= 1 && month <= 12;
}

const digit = fc.constantFrom(...ASCII_DIGITS.split(''));
const digits = (min, max) => fc.array(digit, { minLength: min, maxLength: max }).map((a) => a.join(''));
const year = digits(4, 4);
const validMonth = fc.integer({ min: 1, max: 12 }).map((m) => String(m).padStart(2, '0'));
const invalidMonth = fc
  .integer({ min: 0, max: 99 })
  .filter((m) => m < 1 || m > 12)
  .map((m) => String(m).padStart(2, '0'));
const validPeriod = fc.tuple(year, validMonth).map(([y, m]) => y + m);

// Candidate strings biased toward the interesting region around the pattern.
const candidate = fc.oneof(
  validPeriod,
  fc.tuple(year, invalidMonth).map(([y, m]) => y + m),
  digits(0, 9),
  fc.tuple(fc.string({ maxLength: 3 }), validPeriod, fc.string({ maxLength: 3 })).map(([a, p, b]) => a + p + b),
  fc.tuple(year, fc.constantFrom('-', '/', ' ', '_', '.'), validMonth).map(([y, s, m]) => y + s + m),
  fc.tuple(validPeriod, fc.nat({ max: 5 }), fc.string({ minLength: 1, maxLength: 1 })).map(
    ([p, i, c]) => p.slice(0, i) + c + p.slice(i + 1),
  ),
  fc.string({ maxLength: 10 }),
  fc.string({ unit: 'grapheme', maxLength: 8 }),
);

describe('Property 1: Period validation accepts only a 4-digit year followed by a valid month', () => {
  it('validatePeriod is valid iff the string is 4 digits + month 01-12', () => {
    fc.assert(
      fc.property(candidate, (s) => {
        const result = validatePeriod(s);
        const expected = isValidPeriodOracle(s);
        expect(result.valid).toBe(expected);
        if (!expected) expect(result.reason).toContain('YYYYMM');
      }),
      RUNS,
    );
  });

  it('every 4-digit year with a month 01-12 is accepted and returned unchanged', () => {
    fc.assert(
      fc.property(validPeriod, (p) => {
        expect(validatePeriod(p)).toEqual({ valid: true });
        expect(assertValidPeriod(p)).toBe(p);
      }),
      RUNS,
    );
  });

  it('assertValidPeriod throws a ValidationError stating YYYYMM for every invalid input', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          candidate.filter((s) => !isValidPeriodOracle(s)),
          fc.oneof(fc.integer(), fc.constant(null), fc.constant(undefined), fc.boolean(), fc.array(fc.integer())),
        ),
        (p) => {
          let error;
          try {
            assertValidPeriod(p);
          } catch (e) {
            error = e;
          }
          expect(error).toBeInstanceOf(ValidationError);
          expect(error.message).toContain('YYYYMM');
        },
      ),
      RUNS,
    );
  });
});
