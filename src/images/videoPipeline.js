// Video pipeline (design section 9, Requirements 4.8, 4.9, 4.14, 17.1, 17.3 to 17.6, 17.10, 20.12, 20.15).
// Receives the `videos` list that `selectMedia` produced for one dog (mp4/webm/mov whose extension and
// mimeType agree; mov is transcoded to mp4; every other file was already skipped from metadata and is never downloaded here).
// Output names are built only from the Dog_Slug, a sequence number and the allowlist extension.
import { mkdir, writeFile, readdir, lstat } from 'node:fs/promises';
import path from 'node:path';
import {
  MiB,
  SITE_WARN_BYTES,
  SITE_MAX_BYTES,
  classifyMedia,
  fileExtension,
  allowlistEntryForExtension,
  videoSizePolicy,
  MOV_SOURCE_MAX_BYTES,
} from '../domain/media.js';
import { ValidationError } from '../errors.js';
import { stripVideoMetadata, transcodeMovToMp4 } from './stripVideoMetadata.js';

export const DEFAULT_OUT_DIR = 'dist';
export const VIDEOS_SUBDIR = 'videos';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function assertSlug(slug) {
  if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) {
    throw new ValidationError('Invalid Dog_Slug for video output: expected lowercase letters, digits and hyphens.');
  }
}

/**
 * Resolves `relativePath` inside `outDir` and refuses anything that escapes it.
 * @returns {string} absolute path
 */
function confinedPath(outDir, relativePath) {
  const root = path.resolve(outDir);
  const target = path.resolve(root, relativePath);
  const rel = path.relative(root, target);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new ValidationError('Output path escapes the output directory.');
  }
  return target;
}

/**
 * Relative output path of the n-th video of a dog: `videos/{slug}-{n}.{mp4|webm}`.
 * The extension comes from the allowlist entry, never from the Drive name.
 * @param {string} slug
 * @param {number} n 1-based sequence number
 * @param {'mp4' | 'webm'} extension
 */
export function videoOutputPath(slug, n, extension) {
  assertSlug(slug);
  if (!Number.isInteger(n) || n < 1) throw new ValidationError('Video sequence number must be a positive integer.');
  if (extension !== 'mp4' && extension !== 'webm') throw new ValidationError('Video extension must be mp4 or webm.');
  return `${VIDEOS_SUBDIR}/${slug}-${n}.${extension}`;
}

/**
 * Downloads the accepted videos of one dog and writes them under `{outDir}/videos/`.
 *
 * @param {object} params
 * @param {string} params.dogName  Dog name used in warnings.
 * @param {string} params.slug     Dog_Slug used in output names.
 * @param {Array<{ id: string, name: string, mimeType: string, size?: number }>} params.videos
 *        The `videos` list returned by `selectMedia`.
 * @param {{ downloadFile: (fileId: string) => Promise<Buffer> }} params.driveClient
 * @param {string} [params.outDir='dist']
 * @returns {Promise<{ videos: Array<{ path: string, mimeType: 'video/mp4' | 'video/webm', sizeBytes: number }>,
 *                     warnings: Array<object> }>}
 *          `path` is relative to `outDir` (e.g. `videos/luna-1.mp4`).
 */
export async function processDogVideos({
  dogName,
  slug,
  videos,
  driveClient,
  outDir = DEFAULT_OUT_DIR,
  stripMetadata = stripVideoMetadata,
  transcodeMov = transcodeMovToMp4,
}) {
  assertSlug(slug);
  if (!driveClient || typeof driveClient.downloadFile !== 'function') {
    throw new Error('processDogVideos requires a Drive client with downloadFile.');
  }
  const result = [];
  const warnings = [];
  let created = false;
  let n = 0;

  for (const file of Array.isArray(videos) ? videos : []) {
    const fileName = file && typeof file.name === 'string' ? file.name : '';

    // Defence in depth: only files that the allowlist classifies as video are ever downloaded.
    const { kind, reason } = classifyMedia(file);
    if (kind !== 'video') {
      warnings.push({ type: 'skipped-file', dogName, fileName, reason: kind === 'image' ? 'type-mismatch' : reason });
      continue;
    }
    const entry = allowlistEntryForExtension(fileExtension(fileName));
    const transcode = entry.transcodeTo === 'mp4';
    const output = transcode ? allowlistEntryForExtension('mp4') : entry;

    const declaredSize = file.size;
    if (transcode) {
      // MOV sources are re-encoded (much smaller): only refuse unknown or huge sources before downloading.
      const size = Number(declaredSize);
      if (!Number.isFinite(size) || size < 0 || size > MOV_SOURCE_MAX_BYTES) {
        warnings.push({ type: 'video-skipped', dogName, fileName, sizeBytes: Number.isFinite(size) ? size : 0 });
        continue;
      }
    } else if (videoSizePolicy(declaredSize) === 'exclude') {
      warnings.push({ type: 'video-skipped', dogName, fileName, sizeBytes: Number.isFinite(Number(declaredSize)) ? Number(declaredSize) : 0 });
      continue;
    }

    const buffer = await driveClient.downloadFile(file.id);

    // Never publish a video with its metadata (it can hold the GPS location): skip it if this fails.
    let cleaned;
    if (transcode) {
      // Transcoding also removes the metadata. Two attempts, then skip with a warning.
      for (let attempt = 1; attempt <= 2 && cleaned === undefined; attempt += 1) {
        try {
          cleaned = await transcodeMov(buffer);
        } catch {
          // retried once below; then reported
        }
      }
      if (cleaned === undefined) {
        warnings.push({ type: 'video-transcode-failed', dogName, fileName });
        continue;
      }
    } else {
      // The downloaded size is authoritative: re-apply the policy in case the metadata was wrong.
      if (videoSizePolicy(buffer.length) === 'exclude') {
        warnings.push({ type: 'video-skipped', dogName, fileName, sizeBytes: buffer.length });
        continue;
      }
      try {
        cleaned = await stripMetadata(buffer, entry.extension);
      } catch {
        warnings.push({ type: 'video-metadata-failed', dogName, fileName });
        continue;
      }
    }

    // Size policy on the published file.
    const outPolicy = videoSizePolicy(cleaned.length);
    if (outPolicy === 'exclude') {
      warnings.push({ type: 'video-skipped', dogName, fileName, sizeBytes: cleaned.length });
      continue;
    }
    if (outPolicy === 'include-with-warning') {
      warnings.push({ type: 'large-video', dogName, fileName, sizeBytes: cleaned.length });
    }

    n += 1;
    const relPath = videoOutputPath(slug, n, output.extension);
    const absPath = confinedPath(outDir, relPath);
    if (!created) {
      await mkdir(path.dirname(absPath), { recursive: true });
      created = true;
    }
    await writeFile(absPath, cleaned);
    result.push({ path: relPath, mimeType: output.mimeType, sizeBytes: cleaned.length });
  }

  return { videos: result, warnings };
}

/**
 * Total size in bytes of every regular file under `dir` (recursive; symlinks are not followed).
 * A missing directory counts as 0.
 * @param {string} dir
 */
export async function computeDirSize(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err && err.code === 'ENOENT') return 0;
    throw err;
  }
  let total = 0;
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += await computeDirSize(full);
    else if (entry.isFile()) total += (await lstat(full)).size;
  }
  return total;
}

/**
 * Applies the site size limits to a total size (Requirements 17.6, 17.10).
 * Above 1 GB (SITE_MAX_BYTES) the build fails with a ValidationError naming the size and the limit;
 * above 900 MiB (SITE_WARN_BYTES) it returns a `site-size` warning.
 * @param {number} totalBytes
 * @returns {Array<{ type: 'site-size', totalBytes: number }>}
 */
export function assertSiteSize(totalBytes) {
  if (totalBytes > SITE_MAX_BYTES) {
    const mib = (totalBytes / MiB).toFixed(1);
    throw new ValidationError(
      `The generated site is ${mib} MiB (${totalBytes} bytes), over the 1 GB GitHub Pages limit (${SITE_MAX_BYTES} bytes). ` +
        'Remove or shorten videos in the Drive folders and run the build again.',
    );
  }
  if (totalBytes > SITE_WARN_BYTES) return [{ type: 'site-size', totalBytes }];
  return [];
}

/**
 * Sums the size of the output directory after all files are written (after rendering) and applies
 * `assertSiteSize`. Called by the generator before the deploy step.
 * @param {string} [outDir='dist']
 * @returns {Promise<{ totalBytes: number, warnings: Array<{ type: 'site-size', totalBytes: number }> }>}
 */
export async function checkSiteSize(outDir = DEFAULT_OUT_DIR) {
  const totalBytes = await computeDirSize(outDir);
  return { totalBytes, warnings: assertSiteSize(totalBytes) };
}
