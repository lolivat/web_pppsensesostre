import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { planImageVariants } from '../../src/images/variants.js';

const STANDARD_WIDTHS = [400, 800, 1200, 1600];

describe('planImageVariants (property)', () => {
  // Feature: ppp-sense-sostre-website, Property 36: Image variants never exceed the photo and always include the full size
  // **Validates: Requirements 19.3, 19.4**
  it('returns ascending unique widths <= photo width, ending with the photo width', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1600 }), (width) => {
        const variants = planImageVariants(width);

        // Strictly ascending (implies unique).
        for (let i = 1; i < variants.length; i++) {
          expect(variants[i]).toBeGreaterThan(variants[i - 1]);
        }

        // Never exceeds the photo width.
        for (const v of variants) {
          expect(v).toBeLessThanOrEqual(width);
        }

        // Last element is the full size.
        expect(variants[variants.length - 1]).toBe(width);

        // The other elements are exactly the standard widths smaller than the photo.
        expect(variants.slice(0, -1)).toEqual(STANDARD_WIDTHS.filter((w) => w < width));
      }),
      { numRuns: 200 },
    );
  });
});
