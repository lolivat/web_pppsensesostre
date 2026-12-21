// Unit tests for the video pipeline (Requirements 4.8, 4.9, 4.15, 17.3, 17.4, 17.5, 17.6, 17.10).
// The Drive client is mocked; the whole folder listing goes through selectMedia, then processDogVideos.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, mkdir, rm, readdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { selectMedia, MiB, SITE_WARN_BYTES, SITE_MAX_BYTES } from '../../src/domain/media.js';
import { processDogVideos, assertSiteSize, checkSiteSize } from '../../src/images/videoPipeline.js';
import { formatWarning } from '../../src/report/warnings.js';
import { ValidationError } from '../../src/errors.js';

const DOG = '202401_Luna';

function mockDriveClient(sizes) {
  const calls = [];
  return {
    calls,
    async downloadFile(fileId) {
      calls.push(fileId);
      if (!(fileId in sizes)) throw new Error(`unexpected download of ${fileId}`);
      return Buffer.alloc(sizes[fileId]);
    },
  };
}

async function runFolder(files, sizes, outDir, { transcodeMov = async (b) => b.subarray(0, Math.ceil(b.length / 10)) } = {}) {
  const selected = selectMedia(DOG, files);
  const driveClient = mockDriveClient(sizes);
  const out = await processDogVideos({ dogName: DOG, slug: 'luna', videos: selected.videos, driveClient, outDir, stripMetadata: async (b) => b, transcodeMov });
  return { selected, out, driveClient, warnings: [...selected.warnings, ...out.warnings] };
}

describe('processDogVideos', () => {
  let outDir;

  beforeEach(async () => {
    outDir = await mkdtemp(path.join(os.tmpdir(), 'ppp-video-'));
  });

  afterEach(async () => {
    await rm(outDir, { recursive: true, force: true });
  });

  it('includes a 60 MiB video with a large-video warning', async () => {
    const size = 60 * MiB;
    const { out, driveClient } = await runFolder(
      [{ id: 'v1', name: 'paseo.mp4', mimeType: 'video/mp4', size }],
      { v1: size },
      outDir,
    );
    expect(driveClient.calls).toEqual(['v1']);
    expect(out.videos).toEqual([{ path: 'videos/luna-1.mp4', mimeType: 'video/mp4', sizeBytes: size }]);
    expect(out.warnings).toEqual([{ type: 'large-video', dogName: DOG, fileName: 'paseo.mp4', sizeBytes: size }]);
    expect(await readdir(path.join(outDir, 'videos'))).toEqual(['luna-1.mp4']);
    const msg = formatWarning(out.warnings[0]);
    expect(msg).toContain('paseo.mp4');
    expect(msg).toContain(DOG);
    expect(msg).toContain('60.0 MiB');
  });

  it('excludes a 120 MiB video with a video-skipped warning and does not download it', async () => {
    const size = 120 * MiB;
    const { out, driveClient } = await runFolder(
      [{ id: 'v1', name: 'largo.mp4', mimeType: 'video/mp4', size }],
      {},
      outDir,
    );
    expect(driveClient.calls).toEqual([]);
    expect(out.videos).toEqual([]);
    expect(out.warnings).toEqual([{ type: 'video-skipped', dogName: DOG, fileName: 'largo.mp4', sizeBytes: size }]);
    const msg = formatWarning(out.warnings[0]);
    expect(msg).toContain('largo.mp4');
    expect(msg).toContain(DOG);
    expect(msg).toContain('120.0 MiB');
    expect(msg).toContain('100 MiB');
  });

  it('excludes a video whose actual downloaded size is over 100 MiB even if Drive reported less', async () => {
    const actual = 101 * MiB;
    const { out } = await runFolder(
      [{ id: 'v1', name: 'mentira.mp4', mimeType: 'video/mp4', size: 10 * MiB }],
      { v1: actual },
      outDir,
    );
    expect(out.videos).toEqual([]);
    expect(out.warnings).toEqual([{ type: 'video-skipped', dogName: DOG, fileName: 'mentira.mp4', sizeBytes: actual }]);
  });

  it('transcodes an 85 MiB iPhone .MOV to a smaller .mp4 (size policy applied to the output)', async () => {
    const size = 85 * MiB;
    const { warnings, driveClient, out } = await runFolder(
      [{ id: 'm1', name: 'IMG_0001.MOV', mimeType: 'video/quicktime', size }],
      { m1: size },
      outDir,
    );
    expect(driveClient.calls).toEqual(['m1']);
    expect(warnings).toEqual([]);
    expect(out.videos).toEqual([{ path: 'videos/luna-1.mp4', mimeType: 'video/mp4', sizeBytes: Math.ceil(size / 10) }]);
  });

  it('retries a failed MOV transcode once, then skips it with a video-transcode-failed warning', async () => {
    let attempts = 0;
    const failing = async () => {
      attempts += 1;
      throw new Error('ffmpeg failed');
    };
    const { warnings, out } = await runFolder(
      [{ id: 'm1', name: 'IMG_0001.mov', mimeType: 'video/quicktime', size: 1024 }],
      { m1: 1024 },
      outDir,
      { transcodeMov: failing },
    );
    expect(attempts).toBe(2);
    expect(out.videos).toEqual([]);
    expect(warnings).toEqual([{ type: 'video-transcode-failed', dogName: DOG, fileName: 'IMG_0001.mov' }]);
    expect(formatWarning(warnings[0])).toContain('IMG_0001.mov');
  });

  it('succeeds when the second transcode attempt works', async () => {
    let attempts = 0;
    const flaky = async (b) => {
      attempts += 1;
      if (attempts === 1) throw new Error('transient');
      return b;
    };
    const { out } = await runFolder([{ id: 'm1', name: 'a.mov', mimeType: 'video/quicktime', size: 10 }], { m1: 10 }, outDir, { transcodeMov: flaky });
    expect(out.videos.map((v) => v.path)).toEqual(['videos/luna-1.mp4']);
  });

  it('rejects an .mp4 with a non-video mimeType with a skipped-file warning', async () => {
    const { warnings, driveClient, out } = await runFolder(
      [{ id: 'x1', name: 'falso.mp4', mimeType: 'application/octet-stream', size: 1024 }],
      {},
      outDir,
    );
    expect(driveClient.calls).toEqual([]);
    expect(out.videos).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({ type: 'skipped-file', dogName: DOG, fileName: 'falso.mp4' });
    expect(warnings[0].reason).not.toBe('allowed');
    const msg = formatWarning(warnings[0]);
    expect(msg).toContain('falso.mp4');
    expect(msg).toContain(DOG);
  });

  it('accepts an upper-case .MP4 with video/mp4 and writes a lowercase .mp4 output', async () => {
    const size = 2048;
    const { out, warnings, driveClient } = await runFolder(
      [{ id: 'u1', name: 'CLIP.MP4', mimeType: 'video/mp4', size }],
      { u1: size },
      outDir,
    );
    expect(driveClient.calls).toEqual(['u1']);
    expect(warnings).toEqual([]);
    expect(out.videos).toEqual([{ path: 'videos/luna-1.mp4', mimeType: 'video/mp4', sizeBytes: size }]);
  });

  it('numbers accepted videos in order and skips the rejected ones in a mixed folder', async () => {
    const { out, warnings, driveClient } = await runFolder(
      [
        { id: 'a', name: 'a.mp4', mimeType: 'video/mp4', size: 100 },
        { id: 'b', name: 'b.mov', mimeType: 'video/quicktime', size: 100 },
        { id: 'c', name: 'c.webm', mimeType: 'video/webm', size: 200 },
        { id: 'd', name: 'foto.jpg', mimeType: 'image/jpeg', size: 300 },
      ],
      { a: 100, b: 100, c: 200 },
      outDir,
    );
    expect(driveClient.calls).toEqual(['a', 'b', 'c']);
    expect(out.videos.map((v) => v.path)).toEqual(['videos/luna-1.mp4', 'videos/luna-2.mp4', 'videos/luna-3.webm']);
    expect(warnings).toEqual([]);
  });
});

describe('site size limits', () => {
  it('returns no warning at or below 900 MiB', () => {
    expect(assertSiteSize(0)).toEqual([]);
    expect(assertSiteSize(SITE_WARN_BYTES)).toEqual([]);
  });

  it('warns above 900 MiB', () => {
    const total = SITE_WARN_BYTES + 1;
    const warnings = assertSiteSize(total);
    expect(warnings).toEqual([{ type: 'site-size', totalBytes: total }]);
    const msg = formatWarning(warnings[0]);
    expect(msg).toContain('900 MiB');
    expect(msg).toContain(String(total));
  });

  it('does not fail at exactly 1 GB', () => {
    expect(assertSiteSize(SITE_MAX_BYTES)).toEqual([{ type: 'site-size', totalBytes: SITE_MAX_BYTES }]);
  });

  it('fails above 1 GB with a message naming the size and the limit', () => {
    const total = SITE_MAX_BYTES + 5 * MiB;
    let error;
    try {
      assertSiteSize(total);
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.message).toContain(String(total));
    expect(error.message).toContain('1029.0 MiB');
    expect(error.message).toContain('1 GB');
    expect(error.message).toContain(String(SITE_MAX_BYTES));
  });

  it('checkSiteSize sums the files of the output directory', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ppp-site-'));
    try {
      await writeFile(path.join(dir, 'index.html'), Buffer.alloc(1000));
      const sub = path.join(dir, 'videos');
      await mkdir(sub);
      await writeFile(path.join(sub, 'luna-1.mp4'), Buffer.alloc(500));
      expect(await checkSiteSize(dir)).toEqual({ totalBytes: 1500, warnings: [] });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
