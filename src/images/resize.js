// Image resizer (Requirements 4.7, 19.1, 19.2, 19.5, 20.13).

import sharp from 'sharp';

export const MAX_IMAGE_WIDTH = 1600;
export const JPEG_QUALITY = 90;

/**
 * Applies EXIF orientation, then resizes so the width is <= maxWidth without
 * enlarging and keeping the aspect ratio. Encodes JPEG quality 90 with 4:4:4
 * chroma subsampling. No metadata is kept (sharp drops EXIF, GPS, XMP and ICC
 * unless withMetadata/keepMetadata is called). No colour change is applied.
 *
 * @param {Buffer} buffer Source image (jpeg, png or webp).
 * @param {number} [maxWidth=1600]
 * @returns {Promise<{ buffer: Buffer, width: number, height: number }>}
 */
export async function resizeToMaxWidth(buffer, maxWidth = MAX_IMAGE_WIDTH) {
  const { data, info } = await sharp(buffer)
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY, chromaSubsampling: '4:4:4' })
    .toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height };
}
