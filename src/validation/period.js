// Period validator (Requirement 1.3).
// A Period is a 4-digit year followed by a month 01-12, e.g. "202612".
import { ValidationError } from '../errors.js';

const PERIOD_PATTERN = /^(\d{4})(\d{2})$/;

/**
 * Checks a Period without throwing.
 * @param {unknown} period
 * @returns {{ valid: true } | { valid: false, reason: string }}
 */
export function validatePeriod(period) {
  const match = typeof period === 'string' ? PERIOD_PATTERN.exec(period) : null;
  if (!match) return { valid: false, reason: 'expected pattern YYYYMM' };
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    return { valid: false, reason: 'expected pattern YYYYMM with month 01-12' };
  }
  return { valid: true };
}

/**
 * Returns the Period unchanged when valid, otherwise throws a ValidationError
 * whose message states the expected pattern YYYYMM.
 * @param {unknown} period
 * @returns {string}
 */
export function assertValidPeriod(period) {
  const result = validatePeriod(period);
  if (!result.valid) {
    throw new ValidationError(
      `Invalid period "${String(period)}": ${result.reason} (4-digit year followed by a month 01-12, e.g. 202612).`,
    );
  }
  return period;
}
