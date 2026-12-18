// Parser for the "Año de llegada" column of the Data_Sheet (Requirements 3.12, 5.4).

/** Earliest accepted arrival year. */
export const MIN_ARRIVAL_YEAR = 1990;

const FOUR_DIGITS = /^[0-9]{4}$/;

/**
 * Parses an arrival year. Accepts only exactly 4 ASCII digits (after trimming)
 * forming a year with 1990 <= year <= buildYear.
 *
 * "2021" -> { valid: true, year: 2021 }
 * "", "21", "2021.0", "03/2021", "1989", String(buildYear + 1) -> { valid: false }
 *
 * @param {string} raw Raw cell value.
 * @param {number} buildYear Build_Year (UTC year of the build date).
 * @returns {{ valid: true, year: number } | { valid: false }}
 */
export function parseArrivalYear(raw, buildYear) {
  if (typeof raw !== 'string') return { valid: false };
  const trimmed = raw.trim();
  if (!FOUR_DIGITS.test(trimmed)) return { valid: false };
  const year = Number(trimmed);
  if (year < MIN_ARRIVAL_YEAR || year > buildYear) return { valid: false };
  return { valid: true, year };
}
