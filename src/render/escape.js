// HTML escaping for every text and attribute value inserted by the renderers (Requirements 5.5, 20.2,
// 20.19, 20.22). Attribute values are always written between double quotes, and the single quote is
// escaped too, so the same function is safe in text and in attribute context.

const ESCAPES = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

/**
 * Escapes `& < > " '`. null and undefined become an empty string; other values are converted with String().
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}
