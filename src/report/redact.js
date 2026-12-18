// Log redaction (Requirement 2.4): every line printed by the generator goes through `redact`
// so raw secret values never reach the workflow logs.

export const REDACTED = '[REDACTED]';

const MAX_PASSES = 5;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Collects the values to hide. Accepts an array of values or an object such as the one
 * returned by loadSecrets. For a JSON service account key, the private key and its ID are
 * also hidden, in raw and JSON-escaped form, since they can be logged on their own.
 */
function collectSecretValues(secrets) {
  const raw = Array.isArray(secrets) ? secrets : Object.values(secrets ?? {});
  const values = new Set();
  for (const value of raw) {
    if (typeof value !== 'string' || value === '') continue;
    values.add(value);
    const trimmed = value.trim();
    if (trimmed !== '' && trimmed !== value) values.add(trimmed);
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        for (const field of ['private_key', 'private_key_id']) {
          const inner = parsed?.[field];
          if (typeof inner === 'string' && inner !== '') {
            values.add(inner);
            values.add(JSON.stringify(inner).slice(1, -1));
          }
        }
      } catch {
        // Not JSON: the raw value is already covered.
      }
    }
  }
  // Longest first so a secret containing another one is replaced as a whole.
  return [...values].sort((a, b) => b.length - a.length);
}

/**
 * Replaces every occurrence of every raw secret value in `line` with REDACTED.
 * The result never contains any of the secret values.
 *
 * @param {unknown} line Log line; non-strings are converted with String().
 * @param {readonly string[] | Record<string, string>} secrets Secret values to hide.
 * @returns {string}
 */
export function redact(line, secrets) {
  let text = String(line);
  const values = collectSecretValues(secrets);
  if (values.length === 0) return text;

  const pattern = new RegExp(values.map(escapeRegExp).join('|'), 'g');
  const leaks = (candidate) => values.some((value) => candidate.includes(value));

  // Repeat in case a replacement joins with surrounding text into a new occurrence.
  for (let pass = 0; pass < MAX_PASSES && leaks(text); pass += 1) {
    text = text.replace(pattern, REDACTED);
  }
  if (!leaks(text)) return text;
  // Pathological secrets (e.g. a substring of the marker itself): drop the line content.
  return leaks(REDACTED) ? '' : REDACTED;
}
