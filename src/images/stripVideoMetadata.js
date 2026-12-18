// Removes all container and stream metadata (creation date, GPS location, device, title...) from a
// video without re-encoding, using ffmpeg: `-map_metadata -1 -c copy` (owner decision D3).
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
