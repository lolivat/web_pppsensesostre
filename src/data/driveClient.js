// Drive client (design section 9). Thin, read-only adapter over Drive v3 `files.list` and `files.get`.
// Listings return metadata only (id, name, mimeType, size) and are never recursive.
// `downloadFile` is the only call that fetches content; callers use it only for files accepted
// by `selectMedia` or `selectImagesOnly`.

import { google } from 'googleapis';
import { FOLDER_MIME_TYPE } from '../domain/media.js';

export const DRIVE_READONLY_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

const LIST_FIELDS = 'nextPageToken, files(id, name, mimeType, size)';
const PAGE_SIZE = 1000;
// Drive IDs are URL-safe base64-like strings. Validating them keeps the query free of injected clauses.
const DRIVE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

function assertDriveId(id, label) {
  if (typeof id !== 'string' || !DRIVE_ID_PATTERN.test(id)) {
    throw new Error(`Invalid Drive ${label} ID: expected a non-empty Drive ID.`);
  }
}

function toEntry(file) {
  const size = file.size === undefined || file.size === null ? undefined : Number(file.size);
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    size: Number.isFinite(size) ? size : undefined,
  };
}

/**
 * Builds a read-only Drive v3 API object from service account credentials.
 * @param {object} credentials Parsed service account key (GOOGLE_SERVICE_ACCOUNT_KEY).
 */
export function buildDriveApi(credentials) {
  const auth = new google.auth.GoogleAuth({ credentials, scopes: [DRIVE_READONLY_SCOPE] });
  return google.drive({ version: 'v3', auth });
}

/**
 * Creates the Drive client around an injected Drive v3 API object (mockable in tests).
 * @param {{ drive: { files: { list: Function, get: Function } } }} deps
 */
export function createDriveClient({ drive }) {
  if (!drive || !drive.files) throw new Error('createDriveClient requires a Drive v3 API object.');

  /**
   * Lists the direct children of one folder (metadata only, all pages, not recursive).
   * Subfolders appear as entries with the folder mimeType.
   * @param {string} folderId
   * @returns {Promise<Array<{ id: string, name: string, mimeType: string, size?: number }>>}
   */
  async function listFiles(folderId) {
    assertDriveId(folderId, 'folder');
    const entries = [];
    let pageToken;
    do {
      const params = {
        q: `'${folderId}' in parents and trashed = false`,
        fields: LIST_FIELDS,
        pageSize: PAGE_SIZE,
      };
      if (pageToken) params.pageToken = pageToken;
      const res = await drive.files.list(params);
      const data = (res && res.data) || {};
      for (const file of data.files ?? []) entries.push(toEntry(file));
      pageToken = data.nextPageToken || undefined;
    } while (pageToken);
    return entries;
  }

  /**
   * Splits the Pictures_Folder listing into candidate folders and loose files.
   * Loose files are reported by the caller (`loose-file` warning) and never downloaded.
   * @param {string} picturesFolderId Value of GOOGLE_PICTURES_FOLDER_ID.
   */
  async function listPicturesEntries(picturesFolderId) {
    const entries = await listFiles(picturesFolderId);
    const folders = [];
    const looseFiles = [];
    for (const entry of entries) {
      if (entry.mimeType === FOLDER_MIME_TYPE) folders.push(entry);
      else looseFiles.push(entry);
    }
    return { folders, looseFiles };
  }

  /**
   * Downloads the content of one file.
   * @param {string} fileId
   * @returns {Promise<Buffer>}
   */
  async function downloadFile(fileId) {
    assertDriveId(fileId, 'file');
    const res = await drive.files.get({ fileId, alt: 'media' }, { responseType: 'arraybuffer' });
    return Buffer.from(res.data);
  }

  return { listFiles, listPicturesEntries, downloadFile };
}
