// Placeholder detection (owner decision D5): config values that still contain "placeholder"
// (any case) are not real yet, so the links, buttons and data rows that use them are hidden.

const PLACEHOLDER_PATTERN = /placeholder/i;

/**
 * @param {unknown} value
 * @returns {boolean} True when the value is missing, blank or still a placeholder.
 */
export function isPlaceholder(value) {
  return typeof value !== 'string' || value.trim() === '' || PLACEHOLDER_PATTERN.test(value);
}
