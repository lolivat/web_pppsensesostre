// Image variant planner (Requirement 19.3).

const VARIANT_WIDTHS = [400, 800, 1200, 1600];

/**
 * Pure. Given the resized photo width (<= 1600, see resizeToMaxWidth), returns the
 * ascending, unique list of variant widths: every value of [400, 800, 1200, 1600]
 * that is smaller than the width, plus the width itself.
 *
 * @param {number} width Resized photo width in pixels.
 * @returns {number[]}
 */
export function planImageVariants(width) {
  return [...VARIANT_WIDTHS.filter((w) => w < width), width];
}
