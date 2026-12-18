import { describe, it, expect } from 'vitest';
import { createSheetsClient, SHEETS_READONLY_SCOPE, DEFAULT_SHEET_RANGE } from '../../src/data/sheetsClient.js';
import { SheetReadError } from '../../src/errors.js';

function fakeApi(get) {
  return { spreadsheets: { values: { get } } };
}

describe('sheetsClient', () => {
  it('requests only the read-only Sheets scope', () => {
    expect(SHEETS_READONLY_SCOPE).toBe('https://www.googleapis.com/auth/spreadsheets.readonly');
  });

  it('returns the raw rows from spreadsheets.values.get', async () => {
    const calls = [];
    const rows = [['Nombre', 'Sexo'], ['Roïbos', 'macho']];
    const client = createSheetsClient({
      sheetsApi: fakeApi(async (params) => {
        calls.push(params);
        return { data: { values: rows } };
      }),
    });
    await expect(client.readDogSheet('sheet-123')).resolves.toEqual(rows);
    expect(calls).toEqual([{ spreadsheetId: 'sheet-123', range: DEFAULT_SHEET_RANGE }]);
  });

  it('returns [] when the sheet has no values', async () => {
    const client = createSheetsClient({ sheetsApi: fakeApi(async () => ({ data: {} })) });
    await expect(client.readDogSheet('sheet-123')).resolves.toEqual([]);
  });

  it('rejects an invalid service account key without quoting it', () => {
    const key = '{"private_key": "SECRET-VALUE"';
    let error;
    try {
      createSheetsClient({ serviceAccountKey: key });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(SheetReadError);
    expect(error.message).toContain('GOOGLE_SERVICE_ACCOUNT_KEY');
    expect(error.message).not.toContain('SECRET-VALUE');
  });

  it('removes credential values from API error messages', async () => {
    const privateKey = '-----BEGIN PRIVATE KEY-----\nabc123\n-----END PRIVATE KEY-----\n';
    const client = createSheetsClient({
      serviceAccountKey: JSON.stringify({ client_email: 'sa@example.iam.gserviceaccount.com', private_key: privateKey }),
      sheetsApi: fakeApi(async () => {
        throw new Error(`boom with key ${privateKey} and header Bearer ya29.tokenvalue`);
      }),
    });
    const error = await client.readDogSheet('sheet-123').catch((e) => e);
    expect(error).toBeInstanceOf(SheetReadError);
    expect(error.message).toContain('Cannot read the Data_Sheet');
    expect(error.message).not.toContain('abc123');
    expect(error.message).not.toContain('ya29.tokenvalue');
  });

  // Requirement 3.5: a sheet read failure is reported as SheetReadError with a descriptive message.
  describe('sheet read failure', () => {
    const privateKey = '-----BEGIN PRIVATE KEY-----\nsecretkeybody\n-----END PRIVATE KEY-----\n';
    const serviceAccountKey = JSON.stringify({
      client_email: 'sa@example.iam.gserviceaccount.com',
      private_key: privateKey,
      private_key_id: 'key-id-secret-42',
    });

    function apiError(status, message) {
      const error = new Error(message);
      error.code = status;
      error.response = { status, headers: { authorization: 'Bearer ya29.secrettoken' } };
      return error;
    }

    it('reports a bad sheet ID (HTTP 404) with a hint to check GOOGLE_SHEET_ID', async () => {
      const client = createSheetsClient({
        serviceAccountKey,
        sheetsApi: fakeApi(async () => {
          throw apiError(404, 'Requested entity was not found.');
        }),
      });
      const error = await client.readDogSheet('bad-sheet-id').catch((e) => e);
      expect(error).toBeInstanceOf(SheetReadError);
      expect(error.message).toBe(
        'Cannot read the Data_Sheet (HTTP 404): Requested entity was not found. (check GOOGLE_SHEET_ID)',
      );
      expect(error.message).not.toContain('secretkeybody');
      expect(error.message).not.toContain('key-id-secret-42');
      expect(error.message).not.toContain('ya29.secrettoken');
    });

    it('reports a permission error (HTTP 403) with a hint to share the sheet with the service account', async () => {
      const client = createSheetsClient({
        serviceAccountKey,
        sheetsApi: fakeApi(async () => {
          throw apiError(403, 'The caller does not have permission');
        }),
      });
      const error = await client.readDogSheet('sheet-123').catch((e) => e);
      expect(error).toBeInstanceOf(SheetReadError);
      expect(error.message).toContain('Cannot read the Data_Sheet (HTTP 403): The caller does not have permission');
      expect(error.message).toContain('share the Data_Sheet (or the Drive root folder) with the service account as Viewer');
      expect(error.message).not.toContain('secretkeybody');
      expect(error.message).not.toContain('BEGIN PRIVATE KEY');
      expect(error.message).not.toContain('key-id-secret-42');
      expect(error.message).not.toContain('ya29.secrettoken');
      expect(error.cause).toBeUndefined();
    });
  });
});
