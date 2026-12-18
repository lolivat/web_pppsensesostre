import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { resizeToMaxWidth } from '../src/images/resize.js';

function solid(width, height, background = { r: 200, g: 40, b: 30 }) {
  return sharp({ create: { width, height, channels: 3, background } }).jpeg().toBuffer();
}

describe('resizeToMaxWidth', () => {
  it('downsizes wide images to 1600 keeping the aspect ratio', async () => {
    const out = await resizeToMaxWidth(await solid(3200, 1800));
    expect(out.width).toBe(1600);
    expect(out.height).toBe(900);
    const meta = await sharp(out.buffer).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.width).toBe(1600);
    expect(meta.chromaSubsampling).toBe('4:4:4');
  });

  it('never enlarges small images', async () => {
    const out = await resizeToMaxWidth(await solid(640, 480));
    expect(out).toMatchObject({ width: 640, height: 480 });
  });

  it('respects a custom maxWidth', async () => {
    const out = await resizeToMaxWidth(await solid(1000, 500), 400);
    expect(out).toMatchObject({ width: 400, height: 200 });
  });

  it('applies EXIF orientation and drops all metadata', async () => {
    // Orientation 6 = rotate 90° clockwise: a 300x100 stored image displays as 100x300.
    const input = await sharp({ create: { width: 300, height: 100, channels: 3, background: '#ff0000' } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .withExif({ IFD0: { Copyright: 'secret' }, IFD3: { GPSLatitudeRef: 'N' } })
      .toBuffer();
    expect((await sharp(input).metadata()).orientation).toBe(6);

    const out = await resizeToMaxWidth(input);
    expect(out).toMatchObject({ width: 100, height: 300 });
    const meta = await sharp(out.buffer).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect(meta.icc).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
  });

  it('keeps colour (no greyscale step)', async () => {
    const out = await resizeToMaxWidth(await solid(50, 50));
    const { data } = await sharp(out.buffer).raw().toBuffer({ resolveWithObject: true });
    const [r, g, b] = data;
    expect(r).toBeGreaterThan(g + 50);
    expect(r).toBeGreaterThan(b + 50);
  });
});
