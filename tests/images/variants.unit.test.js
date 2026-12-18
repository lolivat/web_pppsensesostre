import { describe, it, expect } from 'vitest';
import { planImageVariants } from '../../src/images/variants.js';

describe('planImageVariants', () => {
  it('returns only the width itself when smaller than 400', () => {
    expect(planImageVariants(300)).toEqual([300]);
  });

  it('does not duplicate a width equal to a standard variant', () => {
    expect(planImageVariants(400)).toEqual([400]);
    expect(planImageVariants(1600)).toEqual([400, 800, 1200, 1600]);
  });

  it('includes smaller standard widths plus the full width', () => {
    expect(planImageVariants(1000)).toEqual([400, 800, 1000]);
    expect(planImageVariants(1599)).toEqual([400, 800, 1200, 1599]);
  });
});
