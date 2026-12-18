// IBAN validation for the bank transfer Help_Block (Requirements 14.20, 14.21, 14.22, 20.20). Pure.
import { ConfigError } from '../errors.js';

const IBAN_FIELD = 'donations.bank.iban';
const GENERIC_STRUCTURE = /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/;
const ES_STRUCTURE = /^ES\d{22}$/;

/**
 * Removes spaces (any whitespace) and converts letters to upper case.
 * Non-string values yield an empty string.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeIban(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, '').toUpperCase();
}

/**
 * True when the value contains the text "placeholder" (case-insensitive).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPlaceholderIban(value) {
  return typeof value === 'string' && value.toLowerCase().includes('placeholder');
}

/**
 * Computes the IBAN mod-97 remainder: move the first four characters to the end,
 * map letters A-Z to 10-35 and reduce digit by digit to avoid big integers.
 * @param {string} iban Normalized IBAN containing only [A-Z0-9].
 * @returns {number}
 */
function mod97(iban) {
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0);
    const digits = code >= 65 && code <= 90 ? String(code - 55) : ch;
    for (const d of digits) {
      remainder = (remainder * 10 + (d.charCodeAt(0) - 48)) % 97;
    }
  }
  return remainder;
}

/**
 * True only when, after normalizeIban, the value matches the generic IBAN structure,
 * the mod-97 checksum equals 1 and, for country code ES, it is exactly "ES" + 22 digits.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIban(value) {
  const iban = normalizeIban(value);
  if (!GENERIC_STRUCTURE.test(iban)) return false;
  if (iban.startsWith('ES') && !ES_STRUCTURE.test(iban)) return false;
  return mod97(iban) === 1;
}

/**
 * Throws ConfigError naming `donations.bank.iban` when the configured IBAN is neither
 * a Placeholder_IBAN nor a valid IBAN. Called by the Placeholder_Config loader.
 * @param {{ donations?: { bank?: { iban?: unknown } } }} config
 */
export function assertBankConfig(config) {
  const iban = config?.donations?.bank?.iban;
  if (isPlaceholderIban(iban)) return;
  if (!isValidIban(iban)) {
    throw new ConfigError(
      `Invalid IBAN in ${IBAN_FIELD}: the value must be a valid IBAN (mod-97 checksum; for ES, "ES" followed by 22 digits) or contain the text "placeholder".`,
    );
  }
}
