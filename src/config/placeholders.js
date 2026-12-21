// Placeholder_Config loader (config/placeholders.json, shape documented in config/placeholders.schema.json).
// Requirements 7.2, 7.5, 7.6, 9.2, 9.3, 12.2, 14.2, 14.6, 14.7, 14.12, 14.13, 14.16, 14.20, 14.25,
// 14.31, 14.32, 18.5, 20.5, 20.20.
//
// Data privacy: the repository is public. The real Bizum identifier (phone number or ONG donation code)
// and the bank account data (IBAN, beneficiary) are personal or organisation data that the user must
// confirm before publishing; only public data of the organisation account may be committed.
// The default file keeps placeholder values. `donations.bank.privacyNote` repeats this note.
//
// No JSON Schema library is used: validatePlaceholderConfig enforces the schema rules by hand and then
// applies the URL policy (assertConfigUrls), the Internal_Page_Link rule (isInternalPageLink) and the
// IBAN rule (assertBankConfig). Every error is a ConfigError naming the offending field.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ConfigError } from '../errors.js';
import { assertConfigUrls, isInternalPageLink, INTERNAL_PAGES } from '../security/urlPolicy.js';
import { assertBankConfig } from '../security/iban.js';

/** Default location of the Placeholder_Config file. */
export const DEFAULT_PLACEHOLDERS_PATH = fileURLToPath(new URL('../../config/placeholders.json', import.meta.url));

export const NAV_LABEL_KEYS = Object.freeze(['whoWeAre', 'dogs', 'adoption', 'help', 'faq']);
export const HELP_BLOCK_TYPES = Object.freeze(['acoge', 'donate', 'merch', 'links']);
export const HELP_SUB_BLOCK_TYPES = Object.freeze(['bizum', 'bank', 'material']);
export const MERCH_LABELS = Object.freeze(['Calendario', 'Tote bag', 'Sudadera']);
export const REQUIRED_FORMS = Object.freeze(['adoption', 'foster', 'volunteer']);

const LINK_TARGET_KEYS = ['url', 'urlFrom', 'page'];
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
// Relative asset path inside assets/, no sub-folders, no "..", no scheme.
const LOGO_PATH = /^assets\/[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.(svg|png|jpg|jpeg|webp)$/;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

function fail(field, reason) {
  throw new ConfigError(`Invalid Placeholder_Config field ${field}: ${reason}`);
}

function requireObject(value, field) {
  if (!isObject(value)) fail(field, 'expected an object.');
  return value;
}

function requireString(value, field) {
  if (!isNonEmptyString(value)) fail(field, 'expected a non-empty string.');
}

function requireEmailList(value, field) {
  if (!Array.isArray(value) || value.length === 0) fail(field, 'expected at least one email address.');
  value.forEach((item, i) => {
    if (typeof item !== 'string' || !EMAIL.test(item)) fail(`${field}[${i}]`, 'expected an email address.');
  });
}

function validateNavLabels(navLabels) {
  requireObject(navLabels, 'navLabels');
  for (const key of NAV_LABEL_KEYS) requireString(navLabels[key], `navLabels.${key}`);
  const extra = Object.keys(navLabels).filter((key) => !NAV_LABEL_KEYS.includes(key));
  if (extra.length > 0) fail('navLabels', `unknown key(s) ${extra.join(', ')}; expected exactly ${NAV_LABEL_KEYS.join(', ')}.`);
}

function validateContact(contact) {
  requireObject(contact, 'contact');
  if (typeof contact.email !== 'string' || !EMAIL.test(contact.email)) fail('contact.email', 'expected an email address.');
  requireObject(contact.adoption, 'contact.adoption');
  requireEmailList(contact.adoption.to, 'contact.adoption.to');
  requireEmailList(contact.adoption.bcc, 'contact.adoption.bcc');
}

function validateLink(link, field) {
  requireObject(link, field);
  const labels = ['label', 'labelKey'].filter((key) => Object.hasOwn(link, key));
  if (labels.length !== 1) fail(field, 'expected exactly one of label or labelKey.');
  requireString(link[labels[0]], `${field}.${labels[0]}`);

  const targets = LINK_TARGET_KEYS.filter((key) => Object.hasOwn(link, key));
  if (targets.length !== 1) fail(field, 'expected exactly one of url, urlFrom or page.');
  const [target] = targets;
  if (target === 'page' && !isInternalPageLink(link.page)) {
    fail(`${field}.page`, `allowed pages are ${INTERNAL_PAGES.join(', ')}.`);
  }
  if (target === 'urlFrom') requireString(link.urlFrom, `${field}.urlFrom`);
  // url values and resolved urlFrom values are checked by assertConfigUrls.
}

function validateMerchLinks(links, field) {
  const labels = links.map((link) => link.label);
  const ok =
    links.length === MERCH_LABELS.length &&
    MERCH_LABELS.every((label) => labels.includes(label)) &&
    links.every((link) => Object.hasOwn(link, 'url'));
  if (!ok) fail(field, `the merch block needs exactly the buttons ${MERCH_LABELS.join(', ')}, each with a label and a url.`);
}

function validateSubBlocks(subBlocks, field) {
  if (!Array.isArray(subBlocks) || subBlocks.length === 0) fail(field, 'expected a non-empty array of sub-blocks.');
  subBlocks.forEach((sub, j) => {
    const base = `${field}[${j}]`;
    requireObject(sub, base);
    if (!HELP_SUB_BLOCK_TYPES.includes(sub.type)) fail(`${base}.type`, `expected one of ${HELP_SUB_BLOCK_TYPES.join(', ')}.`);
    requireString(sub.titleKey, `${base}.titleKey`);
    requireString(sub.textKey, `${base}.textKey`);
    if (sub.type === 'material') requireString(sub.itemsKey, `${base}.itemsKey`);
  });
}

function validateHelpBlocks(helpBlocks) {
  if (!Array.isArray(helpBlocks) || helpBlocks.length === 0) fail('helpBlocks', 'expected a non-empty array.');
  helpBlocks.forEach((block, i) => {
    const base = `helpBlocks[${i}]`;
    requireObject(block, base);
    if (!HELP_BLOCK_TYPES.includes(block.type)) fail(`${base}.type`, `expected one of ${HELP_BLOCK_TYPES.join(', ')}.`);
    requireString(block.titleKey, `${base}.titleKey`);
    requireString(block.textKey, `${base}.textKey`);
    if (Object.hasOwn(block, 'summaryKey')) requireString(block.summaryKey, `${base}.summaryKey`);

    if (block.type === 'donate') {
      validateSubBlocks(block.subBlocks, `${base}.subBlocks`);
      return;
    }
    if (!Array.isArray(block.links) || block.links.length === 0) fail(`${base}.links`, 'expected at least one link.');
    block.links.forEach((link, j) => validateLink(link, `${base}.links[${j}]`));
    if (block.type === 'merch') validateMerchLinks(block.links, `${base}.links`);
  });
}

function validateDonations(donations) {
  requireObject(donations, 'donations');
  const bizum = requireObject(donations.bizum, 'donations.bizum');
  requireString(bizum.identifier, 'donations.bizum.identifier');
  requireString(bizum.concept, 'donations.bizum.concept');
  if (Object.hasOwn(bizum, 'url') && bizum.url !== undefined && bizum.url !== null && typeof bizum.url !== 'string') {
    fail('donations.bizum.url', 'expected a string when present.');
  }
  const bank = requireObject(donations.bank, 'donations.bank');
  for (const key of ['iban', 'beneficiary', 'concept', 'privacyNote']) requireString(bank[key], `donations.bank.${key}`);
}

/**
 * Validates a parsed Placeholder_Config. Throws ConfigError naming the first offending field.
 * @param {unknown} config Parsed config/placeholders.json.
 * @param {object} [content] Optional Content_Config, so assertConfigUrls also checks FAQ links.
 * @returns {object} The same config object.
 */
export function validatePlaceholderConfig(config, content) {
  if (!isObject(config)) throw new ConfigError('Placeholder_Config must be an object.');

  validateNavLabels(config.navLabels);
  validateContact(config.contact);

  const instagram = requireObject(config.instagram, 'instagram');
  if (typeof instagram.embedsEnabled !== 'boolean') fail('instagram.embedsEnabled', 'expected true or false.');
  requireObject(config.tiktok, 'tiktok');
  const forms = requireObject(config.forms, 'forms');
  for (const key of REQUIRED_FORMS) requireString(forms[key], `forms.${key}`);
  requireObject(config.amazonWishlist, 'amazonWishlist');
  if (config.moreInfoForm !== undefined) {
    const form = requireObject(config.moreInfoForm, 'moreInfoForm');
    requireString(form.url, 'moreInfoForm.url');
    if (form.dogNameEntry !== undefined) requireString(form.dogNameEntry, 'moreInfoForm.dogNameEntry');
  }

  validateHelpBlocks(config.helpBlocks);
  validateDonations(config.donations);

  if (typeof config.logoPath !== 'string' || !LOGO_PATH.test(config.logoPath)) {
    fail('logoPath', 'expected an image file inside assets/, for example assets/placeholder-logo.svg.');
  }

  if (config.volunteerGrid !== undefined) {
    const grid = requireObject(config.volunteerGrid, 'volunteerGrid');
    if (typeof grid.enabled !== 'boolean') fail('volunteerGrid.enabled', 'expected true or false.');
  }

  assertConfigUrls(config, content);
  assertBankConfig(config);
  return config;
}

/**
 * Reads, parses and validates the Placeholder_Config.
 * @param {{ path?: string, content?: object }} [options]
 * @returns {Promise<object>} The validated config.
 */
export async function loadPlaceholderConfig({ path = DEFAULT_PLACEHOLDERS_PATH, content } = {}) {
  let raw;
  try {
    raw = await readFile(path, 'utf8');
  } catch (error) {
    throw new ConfigError(`Cannot read Placeholder_Config at ${path}: ${error.code ?? error.message}`);
  }
  let config;
  try {
    config = JSON.parse(raw);
  } catch (error) {
    throw new ConfigError(`Placeholder_Config at ${path} is not valid JSON: ${error.message}`);
  }
  return validatePlaceholderConfig(config, content);
}
