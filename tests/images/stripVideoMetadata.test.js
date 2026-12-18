// Video metadata stripping (owner decision D3): the demo video carries a fake GPS location and a
// title; after the pipeline neither may remain. Uses the real ffmpeg/ffprobe.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { stripVideoMetadata } from '../../src/images/stripVideoMetadata.js';
import { processDogVideos } from '../../src/images/videoPipeline.js';

const run = promisify(execFile);
const SAMPLE = fileURLToPath(new URL('../../demo/drive/pictures/202612_roïbos/paseo.mp4', import.meta.url));

async function probe(buffer, entries) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ppp-probe-'));
  try {
    const file = path.join(dir, 'v.mp4');
    await writeFile(file, buffer);
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', entries, '-of', 'json', file]);
    return stdout;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe('stripVideoMetadata', () => {
  it('the sample really carries a location tag (guards the test itself)', async () => {
    expect(await probe(await readFile(SAMPLE), 'format_tags:stream_tags')).toMatch(/location/);
  });

  it('removes location and title tags and keeps a playable video', async () => {
    const out = await stripVideoMetadata(await readFile(SAMPLE), 'mp4');
    expect(await probe(out, 'format_tags:stream_tags')).not.toMatch(/location|41\.3851|demo-secret-title/);
    expect(await probe(out, 'stream=codec_type')).toContain('"video"');
  });

  it('excludes the video with a warning when stripping fails', async () => {
    const outDir = await mkdtemp(path.join(os.tmpdir(), 'ppp-video-'));
    try {
      const driveClient = { downloadFile: async () => Buffer.from('not a video') };
      const videos = [{ id: 'v1', name: 'clip.mp4', mimeType: 'video/mp4', size: 11 }];
      const { videos: out, warnings } = await processDogVideos({ dogName: 'Luna', slug: 'luna', videos, driveClient, outDir });
      expect(out).toEqual([]);
      expect(warnings).toEqual([{ type: 'video-metadata-failed', dogName: 'Luna', fileName: 'clip.mp4' }]);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });
});
