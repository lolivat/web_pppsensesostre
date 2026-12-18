// Client-side catalog filter (Requirements 6.5, 6.6).
// Browser-compatible ES module with no imports: it is shipped as-is to the
// client next to app.js and must not depend on Node-only APIs.

/** Criteria understood by applyFilters, matched against the dog property of the same name. */
export const FILTER_KEYS = Object.freeze(['sex', 'size', 'timeRange']);

/**
 * Normalizes one selection value into the list of accepted values.
 * A string selects one value, an array selects any of its values (OR within a criterion).
 * undefined, null, '' and [] mean "criterion not selected".
 *
 * @param {string | string[] | null | undefined} value
 * @returns {string[]} Accepted values; empty when the criterion is not selected.
 */
function acceptedValues(value) {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.filter((item) => typeof item === 'string' && item !== '');
}

/**
 * Returns the dogs that match every non-empty criterion of the selection,
 * in their original order. An empty selection returns all dogs.
 *
 * @template {{ sex?: string, size?: string, timeRange?: string }} D
 * @param {D[]} dogs
 * @param {{ sex?: string | string[], size?: string | string[], timeRange?: string | string[] } | null | undefined} selection
 * @returns {D[]} A new array (the input array is never mutated).
 */
export function applyFilters(dogs, selection) {
  const criteria = [];
  for (const key of FILTER_KEYS) {
    const values = acceptedValues(selection ? selection[key] : undefined);
    if (values.length > 0) criteria.push([key, values]);
  }
  if (criteria.length === 0) return dogs.slice();
  return dogs.filter((dog) => criteria.every(([key, values]) => values.includes(dog[key])));
}
