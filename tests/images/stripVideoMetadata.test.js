// Video metadata stripping (owner decision D3): the demo video carries a fake GPS location and a
// title; after the pipeline neither may remain. Uses the real ffmpeg/ffprobe.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { stripVideoMetadata, transcodeMovToMp4 } from '../../src/images/stripVideoMetadata.js';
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

/** Generates a short QuickTime .mov (H.264 + AAC) carrying fake location and title tags. */
async function makeMov(width, height) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ppp-mov-'));
  try {
    const file = path.join(dir, 'clip.mov');
    await run('ffmpeg', [
      '-v', 'error', '-y',
      '-f', 'lavfi', '-i', `testsrc=size=${width}x${height}:rate=10:duration=1`,
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-shortest',
      '-metadata', 'location=+41.3851+002.1734/', '-metadata', 'title=demo-secret-title',
      '-metadata', 'com.apple.quicktime.location.ISO6709=+41.3851+002.1734/',
      file,
    ]);
    return await readFile(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe('transcodeMovToMp4 (iPhone .mov)', () => {
  it('outputs an H.264/AAC mp4 with no location or title, shorter side capped at 720', async () => {
    const mov = await makeMov(1440, 1080);
    expect(await probe(mov, 'format_tags')).toMatch(/location|demo-secret-title/);
    const out = await transcodeMovToMp4(mov);
    expect(await probe(out, 'format_tags:stream_tags')).not.toMatch(/location|41\.3851|demo-secret-title/);
    const streams = JSON.parse(await probe(out, 'stream=codec_name,width,height,pix_fmt')).streams;
    const video = streams.find((st) => st.width);
    expect(video).toMatchObject({ codec_name: 'h264', width: 960, height: 720, pix_fmt: 'yuv420p' });
    expect(streams.some((st) => st.codec_name === 'aac')).toBe(true);
    expect(JSON.parse(await probe(out, 'format=format_name')).format.format_name).toContain('mp4');
  }, 60_000);

  it('never upscales a small portrait video', async () => {
    const out = await transcodeMovToMp4(await makeMov(360, 640));
    const video = JSON.parse(await probe(out, 'stream=width,height')).streams.find((st) => st.width);
    expect(video).toMatchObject({ width: 360, height: 640 });
  }, 60_000);

  it('publishes a .mov from a dog folder as .mp4 through processDogVideos', async () => {
    const outDir = await mkdtemp(path.join(os.tmpdir(), 'ppp-video-'));
    try {
      const mov = await makeMov(640, 360);
      const driveClient = { downloadFile: async () => mov };
      const videos = [{ id: 'v1', name: 'IMG_0815.MOV', mimeType: 'video/quicktime', size: mov.length }];
      const res = await processDogVideos({ dogName: 'Pollito', slug: 'pollito', videos, driveClient, outDir });
      expect(res.warnings).toEqual([]);
      expect(res.videos).toEqual([{ path: 'videos/pollito-1.mp4', mimeType: 'video/mp4', sizeBytes: expect.any(Number) }]);
      const published = await readFile(path.join(outDir, 'videos/pollito-1.mp4'));
      expect(published.includes('demo-secret-title')).toBe(false);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  }, 60_000);
});
