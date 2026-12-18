// Shared photo step for the dog photo pipeline and the hero/volunteer pipeline (Requirements 4.7, 4.10,
// 19.1 to 19.5, 20.12, 20.13, 20.21). Verifies that downloaded content decodes as jpeg, png or webp,
// re-encodes it from decoded pixels at the widths planned by `planImageVariants` and writes
// `{outDir}/images/{baseName}-{width}.jpg`. Output names come only from the caller's generated base name.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { ValidationError } from '../errors.js';
import { resizeToMaxWidth } from './resize.js';
import { planImageVariants } from './variants.js';

export const IMAGES_SUBDIR = 'images';
const DECODABLE_FORMATS = new Set(['jpeg', 'png', 'webp']);
// Generated base names: a slug or fixed prefix followed by '-{n}' (e.g. 'luna-2', 'hero-1').
const BASE_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*-[1-9][0-9]*$/;

/**
 * True when sharp decodes the buffer and detects jpeg, png or webp.
 * @param {Buffer} buffer
 */
export async function decodesAsAllowedImage(buffer) {
  try {
    const meta = await sharp(buffer).metadata();
    return DECODABLE_FORMATS.has(meta.format);
  } catch {
    return false;
  }
}

/**
 * Resolves `relativePath` inside `outDir` and refuses anything that escapes it.
 * @returns {string} absolute path
 */
export function confinedPath(outDir, relativePath) {
  const root = path.resolve(outDir);
  const target = path.resolve(root, relativePath);
  const rel = path.relative(root, target);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new ValidationError('Output path escapes the output directory.');
  }
  return target;
}

/**
 * Relative output path of one variant: `images/{baseName}-{width}.jpg`.
 * @param {string} baseName generated name such as 'luna-1'
 * @param {number} width
 */
export function variantPath(baseName, width) {
  if (typeof baseName !== 'string' || !BASE_NAME_PATTERN.test(baseName)) {
    throw new ValidationError('Invalid generated image name: expected lowercase letters, digits and hyphens ending in -{n}.');
  }
  if (!Number.isInteger(width) || width < 1) throw new ValidationError('Image variant width must be a positive integer.');
  return `${IMAGES_SUBDIR}/${baseName}-${width}.jpg`;
}

/**
 * Verifies, resizes and writes one photo.
 *
 * @param {Buffer} original downloaded content
 * @param {string} baseName generated name, e.g. 'luna-1'
 * @param {string} outDir
 * @returns {Promise<null | { path: string, width: number, height: number,
 *   variants: { width: number, path: string }[] }>} null when the content does not decode as
 *   jpeg/png/webp (the caller records `corrupt-image`). Paths are relative to outDir.
 */
export async function writePhotoVariants(original, baseName, outDir) {
  if (!(await decodesAsAllowedImage(original))) return null;
  let resized;
  try {
    resized = await resizeToMaxWidth(original);
  } catch {
    return null;
  }

  const outputs = [];
  for (const width of planImageVariants(resized.width)) {
    const buffer = width === resized.width ? resized.buffer : (await resizeToMaxWidth(original, width)).buffer;
    const relPath = variantPath(baseName, width);
    outputs.push({ width, relPath, absPath: confinedPath(outDir, relPath), buffer });
  }
  await mkdir(path.dirname(outputs[0].absPath), { recursive: true });
  for (const o of outputs) await writeFile(o.absPath, o.buffer);

  const variants = outputs.map((o) => ({ width: o.width, path: o.relPath }));
  return {
    path: variants[variants.length - 1].path,
    width: resized.width,
    height: resized.height,
    variants,
  };
}
