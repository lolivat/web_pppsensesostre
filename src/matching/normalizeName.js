// Name normalizer (Requirements 3.2, 3.8, 4.2): case, accent and whitespace insensitive comparison key.

/**
 * Strips accents (NFD + combining marks), trims, collapses internal whitespace and lowercases.
 * "  Roïbos " -> "roibos"; "Año  de llegada" -> "ano de llegada".
 *
 * @param {unknown} raw Value to normalize; null and undefined become "", other non-strings are stringified.
 * @returns {string}
 */
export function normalizeName(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}
