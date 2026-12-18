// Year-based Time_Range calculator (Requirements 6.3, 6.4).

/** Spanish labels for the four Time_Ranges, in display order. */
export const TIME_RANGE_LABELS = Object.freeze({
  '<1y': 'Menos de 1 año',
  '1-2y': '1-2 años',
  '3-5y': '3-5 años',
  '>5y': 'Más de 5 años',
});

/**
 * Computes the Time_Range of a dog from years = buildYear - arrivalYear:
 *   0 -> '<1y', 1..2 -> '1-2y', 3..5 -> '3-5y', >= 6 -> '>5y'.
 *
 * @param {number} buildYear Build_Year.
 * @param {number} arrivalYear Arrival year, already validated by parseArrivalYear (<= buildYear).
 * @returns {'<1y' | '1-2y' | '3-5y' | '>5y'}
 * @throws {RangeError} When the years are not integers or arrivalYear is after buildYear.
 */
export function computeTimeRange(buildYear, arrivalYear) {
  if (!Number.isInteger(buildYear) || !Number.isInteger(arrivalYear)) {
    throw new RangeError(`Years must be integers (build ${buildYear}, arrival ${arrivalYear}).`);
  }
  const years = buildYear - arrivalYear;
  if (years < 0) {
    throw new RangeError(`Arrival year ${arrivalYear} is after build year ${buildYear}.`);
  }
  if (years === 0) return '<1y';
  if (years <= 2) return '1-2y';
  if (years <= 5) return '3-5y';
  return '>5y';
}
