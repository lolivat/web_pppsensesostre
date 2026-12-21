import { describe, it, expect } from 'vitest';
import {
  MiB,
  VIDEO_WARN_BYTES,
  VIDEO_MAX_BYTES,
  SITE_WARN_BYTES,
  SITE_MAX_BYTES,
  FOLDER_MIME_TYPE,
  classifyMedia,
  selectMedia,
  videoSizePolicy,
} from '../src/domain/media.js';

const c = (name, mimeType) => classifyMedia({ name, mimeType, size: 1000 });

describe('classifyMedia', () => {
  it('accepts every allowlist pair, extension case-insensitive', () => {
    expect(c('a.jpg', 'image/jpeg')).toEqual({ kind: 'image', reason: 'allowed' });
    expect(c('a.JPEG', 'image/jpeg')).toEqual({ kind: 'image', reason: 'allowed' });
    expect(c('a.Png', 'image/png')).toEqual({ kind: 'image', reason: 'allowed' });
    expect(c('a.webp', 'image/webp')).toEqual({ kind: 'image', reason: 'allowed' });
    expect(c('a.MP4', 'video/mp4')).toEqual({ kind: 'video', reason: 'allowed' });
    expect(c('a.webm', 'video/webm')).toEqual({ kind: 'video', reason: 'allowed' });
  });

  it('uses only the last extension segment', () => {
    expect(c('photo.jpg.exe', 'image/jpeg').reason).toBe('extension-not-allowed');
    expect(c('photo.exe.jpg', 'image/jpeg').kind).toBe('image');
  });

  it('rejects files outside the allowlist', () => {
    expect(c('doc.pdf', 'application/pdf').reason).toBe('extension-not-allowed');
    expect(c('x.svg', 'image/svg+xml').reason).toBe('extension-not-allowed');
    expect(c('page.html', 'text/html').reason).toBe('extension-not-allowed');
    expect(c('noext', 'image/jpeg').reason).toBe('extension-not-allowed');
    expect(c('a.jpg', 'image/svg+xml').reason).toBe('mimetype-not-allowed');
    expect(c('a.jpg', 'IMAGE/JPEG').reason).toBe('mimetype-not-allowed');
  });

  it('reports type-mismatch when both are allowlisted but in different entries', () => {
    expect(c('a.jpg', 'video/mp4')).toEqual({ kind: 'ignored', reason: 'type-mismatch' });
    expect(c('a.png', 'image/jpeg').reason).toBe('type-mismatch');
    expect(c('a.webm', 'video/mp4').reason).toBe('type-mismatch');
  });

  it('flags HEIC/HEIF by extension or mimeType', () => {
    expect(c('IMG_1.HEIC', 'image/heic').reason).toBe('heic-unsupported');
    expect(c('a.heif', 'application/octet-stream').reason).toBe('heic-unsupported');
    expect(c('a.jpg', 'image/heif').reason).toBe('heic-unsupported');
  });

  it('accepts MOV (video/quicktime) as a video to transcode; mismatched pairs are ignored', () => {
    expect(c('IMG_2.MOV', 'video/quicktime')).toEqual({ kind: 'video', reason: 'allowed' });
    expect(c('a.mov', 'video/mp4').reason).toBe('type-mismatch');
    expect(c('a.mp4', 'video/quicktime').reason).toBe('type-mismatch');
  });

  it('recognises Drive folders', () => {
    expect(c('extra', FOLDER_MIME_TYPE)).toEqual({ kind: 'ignored', reason: 'folder' });
  });

  it('never throws on malformed input', () => {
    for (const input of [undefined, null, {}, { name: 5, mimeType: {} }, 'a.jpg']) {
      expect(classifyMedia(input).kind).toBe('ignored');
    }
  });
});

describe('selectMedia', () => {
  it('splits a listing and emits one warning per skipped entry', () => {
    const files = [
      { name: '1.jpg', mimeType: 'image/jpeg', size: '10' },
      { name: '2.mp4', mimeType: 'video/mp4', size: '20' },
      { name: '3.heic', mimeType: 'image/heic', size: '30' },
      { name: 'old', mimeType: FOLDER_MIME_TYPE },
      { name: 'notes.txt', mimeType: 'text/plain', size: '5' },
    ];
    const { images, videos, warnings } = selectMedia('Roïbos', files);
    expect(images).toEqual([files[0]]);
    expect(videos).toEqual([files[1]]);
    expect(warnings).toEqual([
      { type: 'skipped-file', dogName: 'Roïbos', fileName: '3.heic', reason: 'heic-unsupported' },
      { type: 'nested-folder', dogName: 'Roïbos', folderName: 'old' },
      { type: 'skipped-file', dogName: 'Roïbos', fileName: 'notes.txt', reason: 'extension-not-allowed' },
    ]);
  });

  it('returns empty lists for an empty or missing listing', () => {
    expect(selectMedia('x', [])).toEqual({ images: [], videos: [], warnings: [] });
    expect(selectMedia('x', undefined)).toEqual({ images: [], videos: [], warnings: [] });
  });
});

describe('videoSizePolicy', () => {
  it('has the documented thresholds', () => {
    expect(VIDEO_WARN_BYTES).toBe(50 * MiB);
    expect(VIDEO_MAX_BYTES).toBe(100 * MiB);
    expect(SITE_WARN_BYTES).toBe(900 * MiB);
    expect(SITE_MAX_BYTES).toBe(1024 * MiB);
  });

  it('applies the boundaries', () => {
    expect(videoSizePolicy(0)).toBe('include');
    expect(videoSizePolicy(50 * MiB)).toBe('include');
    expect(videoSizePolicy(50 * MiB + 1)).toBe('include-with-warning');
    expect(videoSizePolicy(100 * MiB)).toBe('include-with-warning');
    expect(videoSizePolicy(100 * MiB + 1)).toBe('exclude');
  });

  it('accepts Drive string sizes and excludes invalid sizes', () => {
    expect(videoSizePolicy(String(10 * MiB))).toBe('include');
    expect(videoSizePolicy(undefined)).toBe('exclude');
    expect(videoSizePolicy(-1)).toBe('exclude');
    expect(videoSizePolicy('abc')).toBe('exclude');
    expect(videoSizePolicy(NaN)).toBe('exclude');
  });
});
