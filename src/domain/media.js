// Media classification and video size policy (design section 7).
// Pure module: decisions are taken from Drive metadata only, so skipped files are never downloaded.

export const MiB = 1024 * 1024;
export const VIDEO_WARN_BYTES = 50 * MiB; // above this: include, with warning
export const VIDEO_MAX_BYTES = 100 * MiB; // above this: exclude, with warning
export const SITE_WARN_BYTES = 900 * MiB; // total size warning
export const SITE_MAX_BYTES = 1024 * MiB; // GitHub Pages published site limit (1 GB)

export const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';

// Closed allowlist. Each extension is paired with exactly one mimeType.
export const MEDIA_ALLOWLIST = Object.freeze([
  Object.freeze({ extension: 'jpg', mimeType: 'image/jpeg', kind: 'image' }),
  Object.freeze({ extension: 'jpeg', mimeType: 'image/jpeg', kind: 'image' }),
  Object.freeze({ extension: 'png', mimeType: 'image/png', kind: 'image' }),
  Object.freeze({ extension: 'webp', mimeType: 'image/webp', kind: 'image' }),
  Object.freeze({ extension: 'mp4', mimeType: 'video/mp4', kind: 'video' }),
  Object.freeze({ extension: 'webm', mimeType: 'video/webm', kind: 'video' }),
  // iPhone videos: transcoded with ffmpeg to H.264/AAC MP4 (max 720p, metadata removed) before publishing.
  Object.freeze({ extension: 'mov', mimeType: 'video/quicktime', kind: 'video', transcodeTo: 'mp4' }),
]);

/** Largest MOV source accepted for transcoding; the 50/100 MiB policy applies to the MP4 output. */
export const MOV_SOURCE_MAX_BYTES = 500 * MiB;

const HEIC_EXTENSIONS = new Set(['heic', 'heif']);
const HEIC_MIME_TYPES = new Set(['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence']);

const ALLOWED_MIME_TYPES = new Set(MEDIA_ALLOWLIST.map((e) => e.mimeType));

/**
 * Lowercased extension after the last '.', or '' when the name has none.
 * A leading dot alone (".jpg") is treated as a hidden name without extension.
 */
export function fileExtension(name) {
  if (typeof name !== 'string') return '';
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return '';
  return name.slice(dot + 1).toLowerCase();
}

/**
 * Allowlist entry for an extension (case-insensitive), or undefined.
 */
export function allowlistEntryForExtension(extension) {
  if (typeof extension !== 'string') return undefined;
  const ext = extension.toLowerCase();
  return MEDIA_ALLOWLIST.find((e) => e.extension === ext);
}

/**
 * Classifies one Drive file from its metadata.
 * @param {{ name?: string, mimeType?: string, size?: number }} file
 * @returns {{ kind: 'image' | 'video' | 'ignored', reason: string }}
 * Pure and total: never throws.
 */
export function classifyMedia(file) {
  const name = file && typeof file.name === 'string' ? file.name : '';
  const mimeType = file && typeof file.mimeType === 'string' ? file.mimeType : '';
  const ext = fileExtension(name);

  if (mimeType === FOLDER_MIME_TYPE) return { kind: 'ignored', reason: 'folder' };
  if (HEIC_EXTENSIONS.has(ext) || HEIC_MIME_TYPES.has(mimeType.toLowerCase())) {
    return { kind: 'ignored', reason: 'heic-unsupported' };
  }

  const entry = allowlistEntryForExtension(ext);
  if (!entry) return { kind: 'ignored', reason: 'extension-not-allowed' };
  // mimeType must match exactly (Drive reports lowercase canonical values).
  if (!ALLOWED_MIME_TYPES.has(mimeType)) return { kind: 'ignored', reason: 'mimetype-not-allowed' };
  if (entry.mimeType !== mimeType) return { kind: 'ignored', reason: 'type-mismatch' };
  return { kind: entry.kind, reason: 'allowed' };
}

/**
 * Splits the listing of ONE Dog_Folder into images, videos and warnings.
 * Each skipped entry produces exactly one warning; nothing here downloads anything.
 * @param {string} dogName  Dog_Folder subject used in warnings.
 * @param {Array<{ name: string, mimeType: string, size?: number }>} files
 */
export function selectMedia(dogName, files) {
  const images = [];
  const videos = [];
  const warnings = [];
  for (const file of Array.isArray(files) ? files : []) {
    const { kind, reason } = classifyMedia(file);
    const fileName = file && typeof file.name === 'string' ? file.name : '';
    if (kind === 'image') images.push(file);
    else if (kind === 'video') videos.push(file);
    else if (reason === 'folder') warnings.push({ type: 'nested-folder', dogName, folderName: fileName });
    else warnings.push({ type: 'skipped-file', dogName, fileName, reason });
  }
  return { images, videos, warnings };
}

/**
 * @param {number} sizeBytes
 * @returns {'include' | 'include-with-warning' | 'exclude'}
 * Unknown or invalid sizes are excluded (fail safe).
 */
export function videoSizePolicy(sizeBytes) {
  const size = typeof sizeBytes === 'string' && sizeBytes.trim() !== '' ? Number(sizeBytes) : sizeBytes;
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) return 'exclude';
  if (size <= VIDEO_WARN_BYTES) return 'include';
  if (size <= VIDEO_MAX_BYTES) return 'include-with-warning';
  return 'exclude';
}
