// Hero_Folder and Volunteers_Folder photo pipeline (Requirements 8.12, 19.6, 20.21, 23.2, 23.3, 23.6, 24.1 to 24.7).
// Selection is decided from Drive metadata only, so skipped files are never downloaded. Output file names
// come from a fixed prefix and a sequence number; Drive file names are used only for the order and the
// Volunteer_Caption text, never in a path.

import { classifyMedia } from '../domain/media.js';
import { normalizeName } from '../matching/normalizeName.js';
import { writePhotoVariants } from './writeVariants.js';

// Prefix of the output files -> folder label used in warnings.
const FOLDER_LABELS = Object.freeze({ hero: 'hero', voluntario: 'voluntarios' });
const EMPTY_WARNINGS = Object.freeze({ hero: 'hero-empty', voluntario: 'volunteers-empty' });

function fileNameOf(file) {
  return file && typeof file.name === 'string' ? file.name : '';
}

/**
 * Keeps only the Image_Files of a Hero_Folder or Volunteers_Folder listing. Pure: nothing is downloaded.
 * Allowed videos are skipped with reason `images-only`; other ignored files keep their `classifyMedia`
 * reason (HEIC and MOV hints included); subfolders give `nested-folder`.
 *
 * @param {string} folderLabel Folder named in warnings ('hero' or 'voluntarios').
 * @param {Array<{ id?: string, name: string, mimeType: string, size?: number }>} files
 * @returns {{ images: object[], warnings: object[] }}
 */
export function selectImagesOnly(folderLabel, files) {
  const images = [];
  const warnings = [];
  for (const file of Array.isArray(files) ? files : []) {
    const { kind, reason } = classifyMedia(file);
    const fileName = fileNameOf(file);
    if (kind === 'image') images.push(file);
    else if (kind === 'video') warnings.push({ type: 'skipped-file', folderLabel, fileName, reason: 'images-only' });
    else if (reason === 'folder') {
      // The nested-folder formatter names the parent folder through dogName.
      warnings.push({ type: 'nested-folder', dogName: folderLabel, folderLabel, folderName: fileName });
    } else warnings.push({ type: 'skipped-file', folderLabel, fileName, reason });
  }
  return { images, warnings };
}

// Camera, phone and app prefixes of generated file names (IMG_0815.jpeg, PXL_2026..., WhatsApp Image ...).
const GENERATED_NAME_PREFIX = /^(img|dsc|dscn|dscf|pxl|mvimg|vid|pic|photo|foto|image|imagen|screenshot|captura|whatsapp|signal|telegram)(\b|[\s_-]|$)/i;
// Letters (any script, with combining accents), separated by single spaces, hyphens or apostrophes.
const HUMAN_NAME = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;

/**
 * True when a caption looks like one or more human first names ("Marta", "Marta y Pau", "José Luis"):
 * letters and spaces only, no digits, not a camera/phone generated name, at most 60 characters.
 * Generated names such as IMG_0815 or a UUID never pass (they contain digits or a camera prefix).
 * @param {string} caption
 */
export function looksLikeHumanName(caption) {
  if (typeof caption !== 'string') return false;
  const value = caption.normalize('NFC');
  return value.length > 0 && value.length <= 60 && HUMAN_NAME.test(value) && !GENERATED_NAME_PREFIX.test(value);
}

/**
 * Volunteer_Caption from a Drive file name. Pure.
 * '' when the name starts with '_'; otherwise drop the last extension, '_' -> ' ', collapse whitespace, trim.
 * The result is kept only when it looks like a human name (looksLikeHumanName); otherwise '' (no visible
 * caption, generic alt), so names like IMG_0815.jpeg or a UUID are never shown (owner data 2026-12).
 *
 * @param {string} fileName
 * @returns {string}
 */
export function volunteerCaption(fileName) {
  if (typeof fileName !== 'string' || fileName.startsWith('_')) return '';
  const dot = fileName.lastIndexOf('.');
  const base = dot >= 0 ? fileName.slice(0, dot) : fileName;
  const caption = base.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return looksLikeHumanName(caption) ? caption : '';
}

function compareByNormalizedName(a, b) {
  const na = normalizeName(fileNameOf(a));
  const nb = normalizeName(fileNameOf(b));
  if (na !== nb) return na < nb ? -1 : 1;
  // Deterministic tie-break for names equal after normalization.
  const ra = fileNameOf(a);
  const rb = fileNameOf(b);
  if (ra !== rb) return ra < rb ? -1 : 1;
  const ia = String(a?.id ?? '');
  const ib = String(b?.id ?? '');
  return ia < ib ? -1 : ia > ib ? 1 : 0;
}

/**
 * Lists, selects, downloads, verifies, resizes and writes the photos of the Hero_Folder or the
 * Volunteers_Folder.
 *
 * @param {{
 *   folderId: string,
 *   prefix: 'hero' | 'voluntario',
 *   driveClient: { listFiles: Function, downloadFile: Function },
 *   outDir?: string,
 * }} options outDir defaults to 'dist'; files go to {outDir}/images/{prefix}-{n}-{width}.jpg.
 * @returns {Promise<{ photos: Array<{ path: string, width: number, height: number,
 *   variants: { width: number, path: string }[], caption: string }>, warnings: object[] }>}
 *   Photo paths are relative to outDir (e.g. images/hero-1-1600.jpg).
 */
export async function processSitePhotos({ folderId, prefix, driveClient, outDir = 'dist' }) {
  if (!Object.hasOwn(FOLDER_LABELS, prefix)) {
    throw new Error(`processSitePhotos: prefix must be "hero" or "voluntario".`);
  }
  const folderLabel = FOLDER_LABELS[prefix];
  const listing = await driveClient.listFiles(folderId);
  const sorted = [...(Array.isArray(listing) ? listing : [])].sort(compareByNormalizedName);
  const { images, warnings } = selectImagesOnly(folderLabel, sorted);

  const photos = [];
  for (const file of images) {
    const fileName = fileNameOf(file);
    const original = await driveClient.downloadFile(file.id);
    const photo = await writePhotoVariants(original, `${prefix}-${photos.length + 1}`, outDir);
    if (!photo) {
      warnings.push({ type: 'corrupt-image', folderLabel, fileName });
      continue;
    }
    photos.push({ ...photo, caption: prefix === 'voluntario' ? volunteerCaption(fileName) : '' });
  }

  if (photos.length === 0) warnings.push({ type: EMPTY_WARNINGS[prefix] });
  return { photos, warnings };
}
