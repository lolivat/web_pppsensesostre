import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import sharp from 'sharp';
import { resizeToMaxWidth, MAX_IMAGE_WIDTH } from '../../src/images/resize.js';

/** Builds a small solid-colour PNG of the given size (fast to encode/decode). */
function makeImage(width, height, { r, g, b }) {
  return sharp({
    create: { width, height, channels: 3, background: { r, g, b } },
  })
    .png({ compressionLevel: 1 })
    .toBuffer();
}

// Widths biased around the 1600 px boundary plus the full 1..3200 range.
const widthArb = fc.oneof(
  fc.integer({ min: 1, max: 3200 }),
  fc.integer({ min: MAX_IMAGE_WIDTH - 2, max: MAX_IMAGE_WIDTH + 2 }),
);
const heightArb = fc.integer({ min: 1, max: 2400 });
const colourArb = fc.record({
  r: fc.integer({ min: 0, max: 255 }),
  g: fc.integer({ min: 0, max: 255 }),
  b: fc.integer({ min: 0, max: 255 }),
});

describe('resizeToMaxWidth (property)', () => {
  // Feature: ppp-sense-sostre-website, Property 11: Image resizing never exceeds the maximum width, preserves aspect ratio and never enlarges
  // **Validates: Requirements 4.7, 19.2**
  it('never exceeds 1600 px, preserves aspect ratio and never enlarges', async () => {
    await fc.assert(
      fc.asyncProperty(widthArb, heightArb, colourArb, async (width, height, colour) => {
        const input = await makeImage(width, height, colour);
        const out = await resizeToMaxWidth(input);

        // Reported dimensions match the encoded output.
        const meta = await sharp(out.buffer).metadata();
        expect(meta.format).toBe('jpeg');
        expect(meta.width).toBe(out.width);
        expect(meta.height).toBe(out.height);

        expect(out.width).toBeLessThanOrEqual(MAX_IMAGE_WIDTH);

        if (width > MAX_IMAGE_WIDTH) {
          expect(out.width).toBe(MAX_IMAGE_WIDTH);
          const expectedHeight = Math.max(1, (height * MAX_IMAGE_WIDTH) / width);
          expect(Math.abs(out.height - expectedHeight)).toBeLessThanOrEqual(1);
        } else {
          // Never enlarged: dimensions unchanged.
          expect(out.width).toBe(width);
          expect(out.height).toBe(height);
        }
      }),
      { numRuns: 100 },
    );
  }, 120_000);
});
