// Build summary line (Requirements 11.1, 11.3).

/**
 * @param {number} dogCount
 * @param {number} photoCount
 * @param {number} videoCount
 * @param {number} warningCount
 * @param {number} draftCount Content_Entries whose status is "borrador".
 * @returns {string}
 */
export function buildSummary(dogCount, photoCount, videoCount, warningCount, draftCount) {
  return `Dogs published: ${dogCount}. Photos downloaded: ${photoCount}. Videos downloaded: ${videoCount}. Warnings: ${warningCount}. Textos en borrador: ${draftCount}.`;
}
