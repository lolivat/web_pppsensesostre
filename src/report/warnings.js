// Warning formatter (Requirements 4.3, 4.4, 4.5, 4.9 to 4.16, 8.12, 11.2, 11.3, 17.3 to 17.8, 23.3, 23.6, 24.3).
// Every message names its subject (dog, folder, file or row) and carries the row number, file name,
// reason, size and count when the warning has them. HEIC, MOV and images-only skips get an
// actionable hint so a non-technical maintainer knows what to do.

const MiB = 1024 * 1024;

export const HEIC_HINT =
  "HEIC no soportado: exporta la foto como JPEG o ajusta en el iPhone Ajustes > Cámara > Formatos > 'Más compatible'.";
export const MOV_HINT =
  "MOV no soportado: exporta el vídeo como MP4 o usa en el iPhone Ajustes > Cámara > Formatos > 'Más compatible' (H.264).";

export function imagesOnlyHint(folderLabel) {
  return `La carpeta "${folderLabel}" solo acepta fotos (jpg, png o webp).`;
}

function formatSize(bytes) {
  return `${(bytes / MiB).toFixed(1)} MiB (${bytes} bytes)`;
}

// Hero_Folder and Volunteers_Folder warnings put their folder label where dog warnings put the dog name.
function subjectOf(warning) {
  return warning.dogName ?? warning.folderLabel ?? warning.folderName ?? '';
}

function skippedFileMessage(warning) {
  const subject = subjectOf(warning);
  const base = `Skipped file "${warning.fileName}" in folder "${subject}" (reason: ${warning.reason}).`;
  switch (warning.reason) {
    case 'heic-unsupported':
      return `${base} ${HEIC_HINT}`;
    case 'mov-unsupported':
      return `${base} ${MOV_HINT}`;
    case 'images-only':
      return `${base} ${imagesOnlyHint(subject)}`;
    default:
      return base;
  }
}

function genericMessage(warning) {
  const parts = [];
  if (warning.rowNumber !== undefined) parts.push(`row ${warning.rowNumber}`);
  const subject = subjectOf(warning);
  if (subject !== '') parts.push(`"${subject}"`);
  if (warning.fileName !== undefined) parts.push(`file "${warning.fileName}"`);
  if (warning.reason !== undefined) parts.push(`reason: ${warning.reason}`);
  if (warning.sizeBytes !== undefined) parts.push(`size: ${formatSize(warning.sizeBytes)}`);
  if (warning.count !== undefined) parts.push(`count: ${warning.count}`);
  const detail = parts.length > 0 ? ` (${parts.join(', ')})` : '';
  return `Warning ${warning.type ?? 'unknown'}${detail}.`;
}

/**
 * Formats one build warning as a single log line.
 *
 * @param {{ type: string } & Record<string, unknown>} warning
 * @returns {string}
 */
export function formatWarning(warning) {
  switch (warning.type) {
    case 'missing-name':
      return `Row ${warning.rowNumber} skipped: no Nombre value.`;
    case 'unmatched-folder':
      return `Folder "${warning.folderName}" matches no dog in the Sheet.`;
    case 'no-photos':
      return `Dog "${warning.dogName}" has no photos; a placeholder image is shown.`;
    case 'large-video':
      return `Large video "${warning.fileName}" for dog "${warning.dogName}" included: ${formatSize(warning.sizeBytes)}.`;
    case 'video-skipped':
      return `Video "${warning.fileName}" for dog "${warning.dogName}" excluded: ${formatSize(warning.sizeBytes)} is over 100 MiB.`;
    case 'video-metadata-failed':
      return `Video "${warning.fileName}" for dog "${warning.dogName}" excluded: its metadata (date, location) could not be removed. Check that ffmpeg is installed.`;
    case 'video-transcode-failed':
      return `Video "${warning.fileName}" for dog "${warning.dogName}" excluded: the MOV could not be converted to MP4 (two attempts). Check that ffmpeg is installed, or export the video as MP4.`;
    case 'skipped-file':
      return skippedFileMessage(warning);
    case 'corrupt-image':
      return `Image "${warning.fileName}" in folder "${subjectOf(warning)}" discarded: it does not decode as a valid image.`;
    case 'loose-file':
      return `Loose file "${warning.fileName}" in the pictures folder ignored: put it inside a YYYYMM_nombre folder.`;
    case 'nested-folder':
      return `Subfolder "${warning.folderName}" in folder "${warning.dogName}" ignored with its content.`;
    case 'invalid-folder-name':
      return `Folder "${warning.folderName}" ignored: the name does not match YYYYMM_nombre.`;
    case 'invalid-age':
      return `Row ${warning.rowNumber} (dog "${warning.dogName}"): Edad "${warning.rawValue}" is not a non-negative integer and was ignored.`;
    case 'invalid-instagram-url':
      return `Dog "${warning.dogName}": the Instagram value is not a valid Instagram post URL and was ignored.`;
    case 'site-size':
      return `Site size ${formatSize(warning.totalBytes)} is over 900 MiB (GitHub Pages limit: 1 GB).`;
    case 'hero-empty':
      return 'Folder "hero" has no accepted photo; the front page shows the placeholder image.';
    case 'volunteers-empty':
      return 'Folder "voluntarios" has no accepted photo; the volunteer grid is omitted.';
    case 'draft-content':
      return `Textos en borrador: ${warning.count} text(s) in config/content.json still have status "borrador".`;
    default:
      return genericMessage(warning);
  }
}
