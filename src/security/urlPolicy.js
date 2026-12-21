// URL policy for every URL that comes from the Placeholder_Config, the Content_Config or the Data_Sheet.
// Pure functions; assertConfigUrls throws ConfigError naming the offending field.

import { ConfigError } from '../errors.js';

/** Fixed page file names accepted as Internal_Page_Links. */
export const INTERNAL_PAGES = Object.freeze([
  'index.html',
  'manada.html',
  'perros.html',
  'adopta.html',
  'ayuda.html',
  'faq.html',
]);

// Any ASCII control character, whitespace or backslash. The WHATWG URL parser silently strips or
// rewrites these, so a value containing them is rejected instead of being "repaired".
const UNSAFE_CHARS = /[\u0000-\u0020\u007f\\]/;

/**
 * Parses a value as an absolute https URL, or returns null.
 * Rejects non-strings, other schemes, relative values, embedded credentials and an empty host.
 * @param {unknown} value
 * @returns {URL | null}
 */
function parseHttps(value) {
  if (typeof value !== 'string' || value.length === 0) return null;
  if (UNSAFE_CHARS.test(value)) return null;
  if (!/^https:\/\//i.test(value)) return null;

  // Authority = text between "https://" and the first "/", "?" or "#". Any "@" there means userinfo.
  const rest = value.slice('https://'.length);
  const authorityEnd = rest.search(/[/?#]/);
  const authority = authorityEnd === -1 ? rest : rest.slice(0, authorityEnd);
  if (authority.length === 0 || authority.includes('@')) return null;

  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.username !== '' || url.password !== '') return null;
  if (url.hostname === '') return null;
  return url;
}

/**
 * True only for an absolute https URL without embedded credentials.
 * Rejects javascript:, data:, http:, protocol-relative and relative values.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isAllowedHttpsUrl(value) {
  return parseHttps(value) !== null;
}

const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com']);
const INSTAGRAM_PATH = /^\/(p|reel|tv)\/([A-Za-z0-9_-]+)\/?$/;

/**
 * Accepts https://(www.)instagram.com/(p|reel|tv)/<id>[/][?query].
 * @param {unknown} value
 * @returns {{ valid: true, embedUrl: string } | { valid: false }}
 */
export function parseInstagramPostUrl(value) {
  const url = parseHttps(value);
  if (!url) return { valid: false };
  if (!INSTAGRAM_HOSTS.has(url.hostname) || url.port !== '' || url.hash !== '') return { valid: false };
  const match = INSTAGRAM_PATH.exec(url.pathname);
  if (!match) return { valid: false };
  const [, type, id] = match;
  return { valid: true, embedUrl: `https://www.instagram.com/${type}/${id}/embed` };
}

/**
 * Accepts an https URL on host docs.google.com whose path starts with /forms/.
 * embedUrl is the original URL with embedded=true added (other query parameters kept).
 * @param {unknown} value
 * @returns {{ valid: true, embedUrl: string } | { valid: false }}
 */
export function parseGoogleFormUrl(value) {
  const url = parseHttps(value);
  if (!url) return { valid: false };
  if (url.hostname !== 'docs.google.com' || url.port !== '') return { valid: false };
  if (!url.pathname.startsWith('/forms/')) return { valid: false };
  url.searchParams.set('embedded', 'true');
  return { valid: true, embedUrl: url.toString() };
}

/**
 * True only for one of the fixed page file names (no paths, '..', schemes or query strings).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isInternalPageLink(value) {
  return typeof value === 'string' && INTERNAL_PAGES.includes(value);
}

/** Reads a dot path such as "forms.volunteer" from an object; undefined when any step is missing. */
function getPath(obj, path) {
  let current = obj;
  for (const part of path.split('.')) {
    if (current === null || typeof current !== 'object' || !Object.hasOwn(current, part)) return undefined;
    current = current[part];
  }
  return current;
}

function assertHttps(value, field) {
  if (!isAllowedHttpsUrl(value)) {
    throw new ConfigError(
      `Invalid URL in field ${field}: only absolute https URLs without credentials are allowed.`,
    );
  }
}

const isPresent = (value) => value !== undefined && value !== null && value !== '';

/**
 * Validates every URL field of the Placeholder_Config (and FAQ links of the Content_Config).
 * Throws ConfigError naming the first offending field.
 * @param {object} config Placeholder_Config (config/placeholders.json)
 * @param {object} [content] Content_Config (config/content.json)
 */
export function assertConfigUrls(config, content) {
  if (config === null || typeof config !== 'object') {
    throw new ConfigError('Placeholder_Config must be an object.');
  }

  assertHttps(getPath(config, 'instagram.url'), 'instagram.url');
  assertHttps(getPath(config, 'tiktok.url'), 'tiktok.url');

  // Required forms are checked explicitly so a missing one is named; every other forms.* key too.
  assertHttps(getPath(config, 'forms.adoption'), 'forms.adoption');
  assertHttps(getPath(config, 'forms.volunteer'), 'forms.volunteer');
  const forms = config.forms;
  if (forms !== null && typeof forms === 'object') {
    for (const key of Object.keys(forms)) {
      assertHttps(forms[key], `forms.${key}`);
    }
  }

  assertHttps(getPath(config, 'amazonWishlist.url'), 'amazonWishlist.url');

  const moreInfoUrl = getPath(config, 'moreInfoForm.url');
  if (isPresent(moreInfoUrl)) assertHttps(moreInfoUrl, 'moreInfoForm.url');

  const bizumUrl = getPath(config, 'donations.bizum.url');
  if (isPresent(bizumUrl)) assertHttps(bizumUrl, 'donations.bizum.url');

  const helpBlocks = Array.isArray(config.helpBlocks) ? config.helpBlocks : [];
  helpBlocks.forEach((block, i) => {
    const links = block && Array.isArray(block.links) ? block.links : [];
    links.forEach((link, j) => {
      const base = `helpBlocks[${i}].links[${j}]`;
      if (link === null || typeof link !== 'object') {
        throw new ConfigError(`Invalid link in field ${base}: expected an object.`);
      }
      if (Object.hasOwn(link, 'page')) {
        if (!isInternalPageLink(link.page)) {
          throw new ConfigError(
            `Invalid internal link in field ${base}.page: allowed pages are ${INTERNAL_PAGES.join(', ')}.`,
          );
        }
      } else if (Object.hasOwn(link, 'urlFrom')) {
        const resolved = typeof link.urlFrom === 'string' ? getPath(config, link.urlFrom) : undefined;
        if (resolved === undefined) {
          throw new ConfigError(`Invalid reference in field ${base}.urlFrom: config field not found.`);
        }
        assertHttps(resolved, `${base}.url`);
      } else if (Object.hasOwn(link, 'url')) {
        assertHttps(link.url, `${base}.url`);
      } else {
        throw new ConfigError(`Invalid link in field ${base}: expected one of url, urlFrom or page.`);
      }
    });
  });

  const faq = content && Array.isArray(content.faq) ? content.faq : [];
  faq.forEach((entry, i) => {
    const links = entry && Array.isArray(entry.links) ? entry.links : [];
    links.forEach((link, j) => {
      assertHttps(link?.url, `faq[${i}].links[${j}].url`);
    });
  });
}
