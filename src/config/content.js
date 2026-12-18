// Content_Config loader (config/content.json, shape documented in config/content.schema.json).
// Requirements 11.3, 13.2, 25.4, 25.7, 26.1, 26.2, 26.3, 26.5, 26.6, 20.23.
//
// Decision (design, component 13b): all section copy lives in config/content.json, apart from
// config/placeholders.json; both files together form the Placeholder_Config. Every text is a
// Content_Entry `{ text, status }` with status "borrador" or "revisado". The status is metadata
// for the maintainer and is never rendered.
//
// No JSON Schema library is used: validateContentConfig enforces the rules by hand. FAQ link URLs are
// checked by assertConfigUrls (field faq[i].links[j].url), called from validatePlaceholderConfig(config, content).
// The page text key check lives in src/content/pageTextKeys.js (assertContentKeys).

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ConfigError } from '../errors.js';

/** Default location of the Content_Config file. */
export const DEFAULT_CONTENT_PATH = fileURLToPath(new URL('../../config/content.json', import.meta.url));

export const DRAFT_STATUSES = Object.freeze(['borrador', 'revisado']);
export const DRAFT_STATUS = 'borrador';
export const MAX_ADOPTION_STEPS = 5;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

/** True for an object of shape `{ text: string, ... }` (the status is checked separately). */
export function isContentEntry(value) {
  return isObject(value) && typeof value.text === 'string';
}

// While walking, an object is treated as a Content_Entry when its `text` is a string, or when it has a
// `status` and its `text` is not a nested object (so `{ text: 5, status: ... }` is still reported).
// Objects such as `manada.siguesInteresado` whose `text` child is itself an entry are walked into.
function looksLikeEntry(value) {
  if (!isObject(value)) return false;
  if (typeof value.text === 'string') return true;
  return Object.hasOwn(value, 'status') && !isObject(value.text);
}

const childKey = (parent, prop) => (parent === '' ? prop : `${parent}.${prop}`);

/**
 * Walks the whole Content_Config and returns every Content_Entry with its key.
 * Keys are dot paths with list indexes, for example `home.headline`, `faq[0].question`,
 * `help.dona.material.items[2]`.
 * @param {unknown} content
 * @returns {Array<{ key: string, status: unknown }>}
 */
export function collectEntries(content) {
  const entries = [];
  const walk = (value, key) => {
    if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, `${key}[${i}]`));
    } else if (looksLikeEntry(value)) {
      entries.push({ key, status: value.status });
    } else if (isObject(value)) {
      for (const prop of Object.keys(value)) walk(value[prop], childKey(key, prop));
    }
  };
  walk(content, '');
  return entries;
}

/**
 * Throws one ConfigError naming the key of every entry whose status is missing or not
 * "borrador"/"revisado" (Requirement 26.3).
 * @param {unknown} content
 */
export function assertContentStatuses(content) {
  const invalid = collectEntries(content).filter((entry) => !DRAFT_STATUSES.includes(entry.status));
  if (invalid.length > 0) {
    const list = invalid
      .map(({ key, status }) => `${key} (${status === undefined ? 'missing status' : `status ${JSON.stringify(status)}`})`)
      .join(', ');
    throw new ConfigError(
      `Invalid Draft_Status in Content_Config, expected "borrador" or "revisado": ${list}`,
    );
  }
}

/**
 * Number of entries still in draft (status "borrador"). Used for the build summary and the
 * draft-content warning (Requirement 11.3); never fails the build.
 * @param {unknown} content
 * @returns {number}
 */
export function countDrafts(content) {
  return collectEntries(content).filter((entry) => entry.status === DRAFT_STATUS).length;
}

/**
 * Resolves a dot-path text key (for example `help.dona.material.items`) against the Content_Config.
 * @param {unknown} content
 * @param {string} key
 * @returns {unknown} The value, or undefined when any step is missing.
 */
export function getContentValue(content, key) {
  let current = content;
  for (const part of String(key).split('.')) {
    if (!isObject(current) || !Object.hasOwn(current, part)) return undefined;
    current = current[part];
  }
  return current;
}

function fail(field, reason) {
  throw new ConfigError(`Invalid Content_Config field ${field}: ${reason}`);
}

function requireTextEntry(value, field) {
  if (!isContentEntry(value) || value.text.trim() === '') fail(field, 'expected an entry { text, status } with a non-empty text.');
}

/** adoptionSteps: 1 to 5 steps, each with a title and a description (Requirement 13.1, 13.2). */
function validateAdoptionSteps(steps) {
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > MAX_ADOPTION_STEPS) {
    fail('adoptionSteps', `expected a list of 1 to ${MAX_ADOPTION_STEPS} steps.`);
  }
  steps.forEach((step, i) => {
    if (!isObject(step)) fail(`adoptionSteps[${i}]`, 'expected an object with title and description.');
    requireTextEntry(step.title, `adoptionSteps[${i}].title`);
    requireTextEntry(step.description, `adoptionSteps[${i}].description`);
  });
}

/**
 * faq: at least one FAQ_Entry with a non-empty question and answer, optional links of { label, url }
 * (Requirement 25.4, 25.7). The link URLs are checked by assertConfigUrls.
 */
function validateFaq(faq) {
  if (!Array.isArray(faq) || faq.length === 0) fail('faq', 'expected at least one FAQ entry.');
  faq.forEach((item, i) => {
    const base = `faq[${i}]`;
    if (!isObject(item)) fail(base, 'expected an object with question and answer.');
    requireTextEntry(item.question, `${base}.question`);
    requireTextEntry(item.answer, `${base}.answer`);
    if (item.links === undefined) return;
    if (!Array.isArray(item.links)) fail(`${base}.links`, 'expected a list of { label, url }.');
    item.links.forEach((link, j) => {
      if (!isObject(link)) fail(`${base}.links[${j}]`, 'expected an object { label, url }.');
      if (!isNonEmptyString(link.label)) fail(`${base}.links[${j}].label`, 'expected a non-empty string.');
      if (typeof link.url !== 'string') fail(`${base}.links[${j}].url`, 'expected an https URL.');
    });
  });
}

/**
 * Validates a parsed Content_Config: structure of adoptionSteps and faq, then every Draft_Status.
 * The page text key check (assertContentKeys) and the FAQ URL policy (assertConfigUrls) run separately.
 * @param {unknown} content
 * @returns {object} The same content object.
 */
export function validateContentConfig(content) {
  if (!isObject(content)) throw new ConfigError('Content_Config must be an object.');
  validateAdoptionSteps(content.adoptionSteps);
  validateFaq(content.faq);
  assertContentStatuses(content);
  return content;
}

/**
 * Reads, parses and validates the Content_Config.
 * @param {{ path?: string }} [options]
 * @returns {Promise<object>}
 */
export async function loadContentConfig({ path = DEFAULT_CONTENT_PATH } = {}) {
  let raw;
  try {
    raw = await readFile(path, 'utf8');
  } catch (error) {
    throw new ConfigError(`Cannot read Content_Config at ${path}: ${error.code ?? error.message}`);
  }
  let content;
  try {
    content = JSON.parse(raw);
  } catch (error) {
    throw new ConfigError(`Content_Config at ${path} is not valid JSON: ${error.message}`);
  }
  return validateContentConfig(content);
}
