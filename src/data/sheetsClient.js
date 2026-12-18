// Sheets client (Requirements 3.1, 3.5, 20.10).
// Thin adapter over spreadsheets.values.get with the read-only scope. Every failure is reported as a
// SheetReadError whose message describes the failure and never includes credential values.

import { SheetReadError } from '../errors.js';

/** The only scope requested for the Sheets API (Requirement 20.10). */
export const SHEETS_READONLY_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';

/** Default range: every row and column of the first sheet. */
export const DEFAULT_SHEET_RANGE = 'A:ZZ';

/** Number of characters kept from an API error message. */
const MAX_DETAIL_LENGTH = 300;

/**
 * Parses the GOOGLE_SERVICE_ACCOUNT_KEY JSON. The JSON.parse message is never reused because it can
 * quote part of the key.
 * @param {string} serviceAccountKey
 * @returns {object}
 */
export function parseServiceAccountKey(serviceAccountKey) {
  let credentials;
  try {
    credentials = JSON.parse(serviceAccountKey);
  } catch {
    throw new SheetReadError('Cannot read the Data_Sheet: GOOGLE_SERVICE_ACCOUNT_KEY is not valid JSON.');
  }
  if (credentials === null || typeof credentials !== 'object' || !credentials.client_email || !credentials.private_key) {
    throw new SheetReadError(
      'Cannot read the Data_Sheet: GOOGLE_SERVICE_ACCOUNT_KEY must be a service account JSON key with client_email and private_key.',
    );
  }
  return credentials;
}

/**
 * Builds a Sheets v4 API object authenticated with the service account key and the read-only scope.
 * googleapis is imported lazily so tests that inject a fake API never load it.
 * @param {object} credentials Parsed service account key.
 */
async function createSheetsApi(credentials) {
  const { google } = await import('googleapis');
  // JWT is used directly: the GoogleAuth `credentials` option is deprecated in google-auth-library 10.
  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    keyId: credentials.private_key_id,
    scopes: [SHEETS_READONLY_SCOPE],
  });
  return google.sheets({ version: 'v4', auth });
}

// Values that must never appear in an error message.
function secretValues(serviceAccountKey, credentials) {
  return [serviceAccountKey, credentials?.private_key, credentials?.private_key_id]
    .filter((value) => typeof value === 'string' && value.length > 0);
}

function sanitize(text, secrets) {
  let result = String(text ?? '');
  for (const secret of secrets) result = result.split(secret).join('[REDACTED]');
  result = result.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/g, 'Bearer [REDACTED]');
  result = result.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[REDACTED]');
  result = result.replace(/\s+/g, ' ').trim();
  return result.length > MAX_DETAIL_LENGTH ? `${result.slice(0, MAX_DETAIL_LENGTH)}...` : result;
}

function statusOf(error) {
  const status = error?.response?.status ?? error?.status ?? error?.code;
  return typeof status === 'number' || (typeof status === 'string' && /^\d{3}$/.test(status)) ? Number(status) : null;
}

function hintFor(status) {
  if (status === 404) return 'check GOOGLE_SHEET_ID';
  if (status === 401) return 'check GOOGLE_SERVICE_ACCOUNT_KEY';
  if (status === 403) return 'share the Data_Sheet (or the Drive root folder) with the service account as Viewer';
  return null;
}

/**
 * Builds a descriptive SheetReadError from an API failure. The original error is not attached as
 * `cause` because it can carry request headers (access token).
 */
function toSheetReadError(error, secrets) {
  const status = statusOf(error);
  const detail = sanitize(error?.message, secrets) || 'unknown error';
  const hint = hintFor(status);
  const parts = [`Cannot read the Data_Sheet${status ? ` (HTTP ${status})` : ''}: ${detail}`];
  if (hint) parts.push(`(${hint})`);
  return new SheetReadError(parts.join(' '));
}

/**
 * Creates a Sheets client.
 * @param {object} options
 * @param {string} [options.serviceAccountKey] GOOGLE_SERVICE_ACCOUNT_KEY JSON. Required unless sheetsApi is given.
 * @param {{ spreadsheets: { values: { get: Function } } }} [options.sheetsApi] Injected Sheets v4 API (tests).
 * @returns {{ readDogSheet: (sheetId: string, range?: string) => Promise<unknown[][]> }}
 */
export function createSheetsClient({ serviceAccountKey, sheetsApi } = {}) {
  // The key is parsed whenever it is given, so its values are also redacted with an injected API.
  const credentials = sheetsApi && serviceAccountKey === undefined ? null : parseServiceAccountKey(serviceAccountKey);
  const secrets = secretValues(serviceAccountKey, credentials);
  let apiPromise = sheetsApi ? Promise.resolve(sheetsApi) : null;

  return {
    /**
     * Reads every row of the Data_Sheet (the header row included).
     * @param {string} sheetId GOOGLE_SHEET_ID.
     * @param {string} [range]
     * @returns {Promise<unknown[][]>} Raw rows; [] when the sheet is empty.
     * @throws {SheetReadError}
     */
    async readDogSheet(sheetId, range = DEFAULT_SHEET_RANGE) {
      if (typeof sheetId !== 'string' || sheetId.trim() === '') {
        throw new SheetReadError('Cannot read the Data_Sheet: GOOGLE_SHEET_ID is empty.');
      }
      let response;
      try {
        apiPromise ??= createSheetsApi(credentials);
        const api = await apiPromise;
        response = await api.spreadsheets.values.get({ spreadsheetId: sheetId, range });
      } catch (error) {
        throw toSheetReadError(error, secrets);
      }
      const values = response?.data?.values;
      if (values === undefined || values === null) return [];
      if (!Array.isArray(values)) {
        throw new SheetReadError('Cannot read the Data_Sheet: the API returned an unexpected response.');
      }
      return values;
    },
  };
}
