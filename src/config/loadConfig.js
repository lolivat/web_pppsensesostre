// Secrets loader for the Site_Generator (Requirements 2.1, 2.3).
// Secrets come from GitHub Secrets exposed as environment variables; they are never hard-coded.
import { ConfigError } from '../errors.js';

/**
 * GitHub Secrets the generator needs. The Drive_Root_Folder ID is not listed: it is only
 * used to share access, the generator reads the "pictures", hero and "voluntarios" folders directly.
 */
export const REQUIRED_SECRETS = Object.freeze([
  'GOOGLE_SERVICE_ACCOUNT_KEY',
  'GOOGLE_SHEET_ID',
  'GOOGLE_PICTURES_FOLDER_ID',
  'GOOGLE_HERO_FOLDER_ID',
  'GOOGLE_VOLUNTEERS_FOLDER_ID',
]);

/**
 * Reads the required keys from an env-like object.
 * A key counts as missing when it is absent, not a string, or blank (whitespace only).
 * The error message names every missing key and never includes any secret value.
 *
 * @param {Record<string, string | undefined>} env Env-like object, usually process.env.
 * @param {readonly string[]} [requiredKeys] Keys to resolve; defaults to REQUIRED_SECRETS.
 * @returns {Record<string, string>} Map of key to its raw value.
 * @throws {ConfigError} When one or more keys are missing or blank.
 */
export function loadSecrets(env, requiredKeys = REQUIRED_SECRETS) {
  const source = env ?? {};
  const missing = requiredKeys.filter((key) => {
    const value = Object.hasOwn(source, key) ? source[key] : undefined;
    return typeof value !== 'string' || value.trim() === '';
  });
  if (missing.length > 0) {
    throw new ConfigError(`Missing required GitHub Secret(s): ${missing.join(', ')}`);
  }
  return Object.fromEntries(requiredKeys.map((key) => [key, source[key]]));
}
