// Contact links (mailto) and gender wording for the dog page button.
// Every address and the subject are percent-encoded with encodeURIComponent, so CR/LF, '&', '?',
// '#', ',' and spaces inside a value cannot break out of it or inject extra headers.

export const MORE_INFO_SUBJECT_PREFIX = 'Quiero saber más de ';
export const FOSTER_SUBJECT = 'Quiero ser casa de acogida';
export const ADOPTION_SUBJECT = 'Quiero información sobre la adopción';

function toList(value) {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map((v) => String(v));
}

function encodeList(list) {
  return list.map((address) => encodeURIComponent(address)).join(',');
}

/**
 * mailto:<to joined by ','>?bcc=<bcc joined by ','>&subject=<subject>
 * The bcc parameter is omitted when bcc is empty. `to` and `bcc` accept an array or a single string.
 */
export function buildMailto({ to, bcc = [], subject = '' }) {
  const toList_ = toList(to);
  if (toList_.length === 0) {
    throw new TypeError('buildMailto: at least one "to" address is required');
  }
  const bccList = toList(bcc);
  const params = [];
  if (bccList.length > 0) params.push(`bcc=${encodeList(bccList)}`);
  params.push(`subject=${encodeURIComponent(String(subject))}`);
  return `mailto:${encodeList(toList_)}?${params.join('&')}`;
}

// Local normalization (same rules as normalizeName: NFD accent strip, trim, collapse whitespace,
// lowercase) to avoid a dependency on a module owned by another task.
function normalizeSex(sex) {
  if (typeof sex !== 'string') return '';
  return sex
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** 'feminine' (hembra) | 'masculine' (macho) | 'neutral' (anything else). */
export function genderOf(sex) {
  const value = normalizeSex(sex);
  if (value === 'hembra') return 'feminine';
  if (value === 'macho') return 'masculine';
  return 'neutral';
}

/** Button label; escaped by the renderer, never placed in a URL. */
export function moreInfoLabel(sex, name) {
  switch (genderOf(sex)) {
    case 'feminine':
      return 'Cuéntame más de ella';
    case 'masculine':
      return 'Cuéntame más de él';
    default:
      return `Cuéntame más de ${name}`;
  }
}

/** Dog_Page link: To Contact_Email only, subject is the only parameter (no bcc, no cc). */
export function buildMoreInfoLink(contactEmail, name) {
  return buildMailto({ to: [contactEmail], subject: `${MORE_INFO_SUBJECT_PREFIX}${name}` });
}

/** Acoge Help_Block link: To Contact_Email only, no bcc. */
export function buildFosterContactLink(contactEmail) {
  return buildMailto({ to: [contactEmail], subject: FOSTER_SUBJECT });
}

/** Adoption page link: To contact.adoption.to, BCC contact.adoption.bcc, fixed Spanish subject. */
export function buildAdoptionContactLink(adoption) {
  if (!adoption || typeof adoption !== 'object') {
    throw new TypeError('buildAdoptionContactLink: contact.adoption is required');
  }
  return buildMailto({ to: adoption.to, bcc: adoption.bcc, subject: ADOPTION_SUBJECT });
}

/** Pre-fill field id of a Google Form question, for example "entry.123456789". */
export const FORM_ENTRY_ID = /^entry\.\d+$/;

/**
 * Link of the "Cuéntame más" button to the Google Form, pre-filling the dog's name when the
 * question id is known (`?usp=pp_url&entry.N=<name>`, name percent-encoded). Returns null when the
 * form is not configured or its URL is still a placeholder, so the caller can fall back to mailto.
 * A placeholder or malformed entry id only skips the pre-fill: the plain form link still works.
 * @param {{ url?: string, dogNameEntry?: string } | undefined} form
 * @param {string} dogName
 * @returns {string | null}
 */
export function buildMoreInfoFormLink(form, dogName) {
  if (!form || typeof form.url !== 'string' || !form.url.startsWith('https://') || /placeholder/i.test(form.url)) return null;
  const entry = typeof form.dogNameEntry === 'string' ? form.dogNameEntry : '';
  if (!FORM_ENTRY_ID.test(entry)) return form.url;
  const sep = form.url.includes('?') ? '&' : '?';
  return `${form.url}${sep}usp=pp_url&${entry}=${encodeURIComponent(String(dogName))}`;
}
