// Dog photo pipeline and per-dog media orchestration (design section 9; Requirements 4.3 to 4.14, 19.3,
// 20.12, 20.15, 20.17).
//
// For each dog the Dog_Folder listing goes through `selectMedia` exactly once, so every skipped file
// warns exactly once and is never downloaded. The resulting `images` list feeds `processDogPhotos` and
// the `videos` list feeds `processDogVideos`. Output names are built only from the Dog_Slug, a sequence
// number and the variant width (`images/{slug}-{n}-{width}.jpg`); Drive file names never reach a path.

import { selectMedia } from '../domain/media.js';
import { assignSlugs } from '../domain/slug.js';
import { ValidationError } from '../errors.js';
import { matchFoldersToDogs } from '../matching/matchFolders.js';
import { selectPeriodFolders } from '../matching/periodFolders.js';
import { processDogVideos } from './videoPipeline.js';
import { writePhotoVariants } from './writeVariants.js';

export const DEFAULT_OUT_DIR = 'dist';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function assertSlug(slug) {
  if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) {
    throw new ValidationError('Invalid Dog_Slug for photo output: expected lowercase letters, digits and hyphens.');
  }
}

function fileNameOf(file) {
  return file && typeof file.name === 'string' ? file.name : '';
}

/**
 * Downloads, verifies, resizes and writes the accepted images of one dog.
 *
 * @param {object} params
 * @param {string} params.dogName    Dog name, used in the `no-photos` warning.
 * @param {string} [params.folderName] Dog_Folder name used as subject of `corrupt-image` warnings
 *        (defaults to dogName).
 * @param {string} params.slug       Dog_Slug used in output names.
 * @param {Array<{ id: string, name: string, mimeType: string }>} params.images
 *        The `images` list returned by `selectMedia` (never skipped files).
 * @param {{ downloadFile: (fileId: string) => Promise<Buffer> }} params.driveClient
 * @param {string} [params.outDir='dist']
 * @returns {Promise<{ photos: Array<{ path: string, width: number, height: number,
 *   variants: { width: number, path: string }[] }>, warnings: object[] }>}
 *   Paths are relative to outDir (e.g. `images/luna-1-1600.jpg`). Zero valid images give
 *   `photos: []` and a `no-photos` warning naming the dog.
 */
export async function processDogPhotos({ dogName, folderName, slug, images, driveClient, outDir = DEFAULT_OUT_DIR }) {
  assertSlug(slug);
  const list = Array.isArray(images) ? images : [];
  if (list.length > 0 && (!driveClient || typeof driveClient.downloadFile !== 'function')) {
    throw new Error('processDogPhotos requires a Drive client with downloadFile.');
  }
  const subject = folderName ?? dogName;
  const photos = [];
  const warnings = [];
  for (const file of list) {
    const original = await driveClient.downloadFile(file.id);
    const photo = await writePhotoVariants(original, `${slug}-${photos.length + 1}`, outDir);
    if (!photo) {
      warnings.push({ type: 'corrupt-image', dogName: subject, fileName: fileNameOf(file) });
      continue;
    }
    photos.push(photo);
  }
  if (photos.length === 0) warnings.push({ type: 'no-photos', dogName });
  return { photos, warnings };
}

/**
 * Resolves the photos and videos of every dog from the Pictures_Folder for one Period.
 *
 * Steps: list the Pictures_Folder (`loose-file` per loose file, never downloaded), keep the Dog_Folders
 * of the Period (`invalid-folder-name` warnings; throws FolderNotFoundError when none), match them to
 * dogs (`unmatched-folder` warnings), then per matched dog list its folder, call `selectMedia` once and
 * pass `images` to `processDogPhotos` and `videos` to `processDogVideos`. Dogs without a folder get
 * `photos: []`, `videos: []` and a `no-photos` warning. Every input dog is returned, in input order.
 *
 * @param {object} params
 * @param {Array<{ id: string, name: string, slug?: string }>} params.dogs  Parsed dogs. When any dog has
 *        no `slug`, slugs are assigned here with `assignSlugs` over all dog names.
 * @param {string} params.picturesFolderId  GOOGLE_PICTURES_FOLDER_ID.
 * @param {string} params.period            Validated YYYYMM Period.
 * @param {{ listPicturesEntries: Function, listFiles: Function, downloadFile: Function }} params.driveClient
 * @param {string} [params.outDir='dist']
 * @returns {Promise<{ dogs: object[], warnings: object[] }>}
 */
export async function buildDogMedia({ dogs, picturesFolderId, period, driveClient, outDir = DEFAULT_OUT_DIR, stripVideoMetadata }) {
  const inputDogs = Array.isArray(dogs) ? dogs : [];
  const warnings = [];

  const { folders, looseFiles } = await driveClient.listPicturesEntries(picturesFolderId);
  for (const file of looseFiles ?? []) warnings.push({ type: 'loose-file', fileName: fileNameOf(file) });

  const { dogFolders, warnings: folderWarnings } = selectPeriodFolders(folders ?? [], period);
  warnings.push(...folderWarnings);

  const { matches, warnings: matchWarnings } = matchFoldersToDogs(inputDogs, dogFolders);
  warnings.push(...matchWarnings);

  const needSlugs = inputDogs.some((dog) => typeof dog.slug !== 'string' || dog.slug === '');
  const slugs = needSlugs ? assignSlugs(inputDogs.map((dog) => dog.name)) : inputDogs.map((dog) => dog.slug);

  const result = [];
  for (const [index, dog] of inputDogs.entries()) {
    const slug = slugs[index];
    const folder = matches.get(dog.id);
    if (!folder) {
      warnings.push({ type: 'no-photos', dogName: dog.name });
      result.push({ ...dog, slug, photos: [], videos: [] });
      continue;
    }

    const folderName = fileNameOf(folder);
    const listing = await driveClient.listFiles(folder.id);
    const selected = selectMedia(folderName, listing);
    warnings.push(...selected.warnings);

    const photoResult = await processDogPhotos({
      dogName: dog.name,
      folderName,
      slug,
      images: selected.images,
      driveClient,
      outDir,
    });
    warnings.push(...photoResult.warnings);

    const videoResult = await processDogVideos({
      dogName: folderName,
      slug,
      videos: selected.videos,
      driveClient,
      outDir,
      ...(stripVideoMetadata ? { stripMetadata: stripVideoMetadata } : {}),
    });
    warnings.push(...videoResult.warnings);

    result.push({ ...dog, slug, photos: photoResult.photos, videos: videoResult.videos });
  }

  return { dogs: result, warnings };
}
