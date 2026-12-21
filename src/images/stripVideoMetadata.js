// Removes all container and stream metadata (creation date, GPS location, device, title...) from a
// video without re-encoding, using ffmpeg: `-map_metadata -1 -c copy` (owner decision D3).
// iPhone .mov files are transcoded to MP4 instead (transcodeMovToMp4), which also drops the metadata.
// ffmpeg is preinstalled on GitHub's ubuntu runners; set FFMPEG_PATH to use another binary.

import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const EXTENSIONS = new Set(['mp4', 'webm']);

/**
 * @param {Buffer} buffer Original video bytes.
 * @param {'mp4' | 'webm'} extension Allowlisted extension (decides the output container).
 * @returns {Promise<Buffer>} The same streams with every metadata tag and chapter removed.
 * @throws {Error} When ffmpeg is missing or cannot process the file.
 */
export async function stripVideoMetadata(buffer, extension) {
  if (!EXTENSIONS.has(extension)) throw new Error(`stripVideoMetadata: unsupported extension ${extension}`);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ppp-video-strip-'));
  try {
    const input = path.join(dir, `in.${extension}`);
    const output = path.join(dir, `out.${extension}`);
    await writeFile(input, buffer);
    const args = ['-v', 'error', '-y', '-i', input, '-map', '0', '-map_metadata', '-1', '-map_chapters', '-1', '-c', 'copy', '-fflags', '+bitexact', output];
    await run(process.env.FFMPEG_PATH || 'ffmpeg', args, { timeout: 120_000 });
    return await readFile(output);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** ffmpeg arguments of the MOV -> MP4 transcode (exported for tests and documentation). */
export function transcodeArgs(input, output) {
  // Shorter side at most 720 px (720p for landscape and portrait), even dimensions, never upscaled.
  const scale = "scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)'";
  return [
    '-v', 'error', '-y', '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?',
    '-map_metadata', '-1', '-map_chapters', '-1',
    '-vf', scale,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact',
    output,
  ];
}

/**
 * Transcodes an iPhone .mov (QuickTime) to an H.264 + AAC MP4 that plays in every browser:
 * max 720p, CRF 26, preset veryfast, `+faststart`, every metadata tag and chapter removed.
 * @param {Buffer} buffer Original .mov bytes.
 * @returns {Promise<Buffer>} MP4 bytes.
 * @throws {Error} When ffmpeg is missing or cannot process the file.
 */
export async function transcodeMovToMp4(buffer) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ppp-video-mov-'));
  try {
    const input = path.join(dir, 'in.mov');
    const output = path.join(dir, 'out.mp4');
    await writeFile(input, buffer);
    await run(process.env.FFMPEG_PATH || 'ffmpeg', transcodeArgs(input, output), { timeout: 900_000, maxBuffer: 16 * 1024 * 1024 });
    return await readFile(output);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
