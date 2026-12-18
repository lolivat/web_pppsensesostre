// Filter_Panel options builder (Requirement 6.2, Time_Ranges from 6.4).
import { TIME_RANGE_LABELS } from './timeRange.js';

/**
 * Distinct values of one dog property, in first-seen order.
 * Blank values (missing, non-string or whitespace-only, e.g. an empty Tamaño cell)
 * are not filter options.
 *
 * @param {object[]} dogs
 * @param {'sex' | 'size'} key
 * @returns {string[]}
 */
function distinctValues(dogs, key) {
  const seen = new Set();
  for (const dog of dogs) {
    const value = dog[key];
    if (typeof value === 'string' && value.trim() !== '') seen.add(value);
  }
  return [...seen];
}

/**
 * Builds the Filter_Panel options.
 *
 * @param {{ sex: string, size: string }[]} dogs
 * @returns {{
 *   sex: string[],
 *   size: string[],
 *   timeRange: { value: '<1y' | '1-2y' | '3-5y' | '>5y', label: string }[]
 * }} sex and size: distinct values present in the data, first-seen order;
 *   timeRange: always the four fixed year-based ranges in display order.
 */
export function buildFilterOptions(dogs) {
  return {
    sex: distinctValues(dogs, 'sex'),
    size: distinctValues(dogs, 'size'),
    timeRange: Object.entries(TIME_RANGE_LABELS).map(([value, label]) => ({ value, label })),
  };
}
