// Text keys required by each page of the Website, and the check that every one exists in the
// Content_Config (Requirement 26.1, 26.4). Renderers read copy only through these keys.
//
// "layout" is the shared page shell (header and footer) rendered on every page.
// perros.html and dogs/* render only dog data from the Data_Sheet and fixed interface labels, so they
// need no Content_Config key; they are listed so every page is accounted for.

import { ConfigError } from '../errors.js';
import { getContentValue, isContentEntry } from '../config/content.js';

export const LAYOUT_PAGE = 'layout';

/** Keys holding lists (a non-empty array) instead of a single Content_Entry. */
export const LIST_TEXT_KEYS = Object.freeze([
  'manada.teUnes.requirements',
  'help.dona.material.items',
  'adoptionSteps',
  'faq',
]);

/** Text keys required by each page. ayuda.html includes every key referenced by the default helpBlocks. */
export const PAGE_TEXT_KEYS = Object.freeze({
  [LAYOUT_PAGE]: Object.freeze(['footer.text']),
  'index.html': Object.freeze(['home.headline', 'home.cta', 'home.heroAlt']),
  'manada.html': Object.freeze([
    'manada.queHacemos',
    'manada.teUnes.intro',
    'manada.teUnes.requirements',
    'manada.siguesInteresado.text',
    'manada.siguesInteresado.button',
  ]),
  'perros.html': Object.freeze([]),
  'adopta.html': Object.freeze(['adoptionSteps']),
  'ayuda.html': Object.freeze([
    'help.acoge.title',
    'help.acoge.summary',
    'help.acoge.text',
    'help.acoge.formLabel',
    'help.adopta.title',
    'help.adopta.summary',
    'help.adopta.text',
    'help.adopta.label',
    'help.dona.title',
    'help.dona.summary',
    'help.dona.text',
    'help.dona.bizum.title',
    'help.dona.bizum.text',
    'help.dona.bank.title',
    'help.dona.bank.text',
    'help.dona.material.title',
    'help.dona.material.text',
    'help.dona.material.items',
    'help.merch.title',
    'help.merch.text',
    'help.wishlist.title',
    'help.wishlist.summary',
    'help.wishlist.text',
    'help.venAAyudar.title',
    'help.venAAyudar.summary',
    'help.venAAyudar.text',
  ]),
  'faq.html': Object.freeze(['faq']),
  'dogs/*': Object.freeze([]),
});

/**
 * Every text key referenced by the helpBlocks of a Placeholder_Config
 * (titleKey, summaryKey, textKey, labelKey of links, and titleKey, textKey, itemsKey of donate sub-blocks).
 * @param {unknown} helpBlocks
 * @returns {{ keys: string[], listKeys: string[] }}
 */
export function helpBlockTextKeys(helpBlocks) {
  const keys = [];
  const listKeys = [];
  const add = (key) => {
    if (typeof key === 'string' && key !== '' && !keys.includes(key)) keys.push(key);
  };
  const blocks = Array.isArray(helpBlocks) ? helpBlocks : [];
  for (const block of blocks) {
    if (block === null || typeof block !== 'object') continue;
    add(block.titleKey);
    add(block.summaryKey);
    add(block.textKey);
    for (const link of Array.isArray(block.links) ? block.links : []) add(link?.labelKey);
    for (const sub of Array.isArray(block.subBlocks) ? block.subBlocks : []) {
      if (sub === null || typeof sub !== 'object') continue;
      add(sub.titleKey);
      add(sub.textKey);
      add(sub.itemsKey);
      if (typeof sub.itemsKey === 'string' && sub.itemsKey !== '' && !listKeys.includes(sub.itemsKey)) {
        listKeys.push(sub.itemsKey);
      }
    }
  }
  return { keys, listKeys };
}

/**
 * PAGE_TEXT_KEYS with ayuda.html extended by every key the given Placeholder_Config's helpBlocks
 * reference, plus the matching list keys. Use this in the build so a new or renamed help block key is
 * checked too.
 * @param {{ helpBlocks?: unknown }} placeholderConfig
 * @returns {{ pageTextKeys: Record<string, string[]>, listKeys: string[] }}
 */
export function pageTextKeysFor(placeholderConfig) {
  const { keys, listKeys } = helpBlockTextKeys(placeholderConfig?.helpBlocks);
  const ayuda = [...PAGE_TEXT_KEYS['ayuda.html']];
  for (const key of keys) if (!ayuda.includes(key)) ayuda.push(key);
  const allListKeys = [...LIST_TEXT_KEYS];
  for (const key of listKeys) if (!allListKeys.includes(key)) allListKeys.push(key);
  return { pageTextKeys: { ...PAGE_TEXT_KEYS, 'ayuda.html': ayuda }, listKeys: allListKeys };
}

/**
 * Throws one ConfigError naming every required key that does not resolve to a Content_Entry
 * (or, for list keys, to a non-empty array), each with the page that requires it, for example
 * `Missing text key(s): home.headline (index.html), help.acoge.text (ayuda.html)`.
 * @param {unknown} content
 * @param {Record<string, readonly string[]>} [pageTextKeys]
 * @param {{ listKeys?: readonly string[] }} [options]
 */
export function assertContentKeys(content, pageTextKeys = PAGE_TEXT_KEYS, { listKeys = LIST_TEXT_KEYS } = {}) {
  const missing = [];
  for (const [page, keys] of Object.entries(pageTextKeys)) {
    for (const key of keys) {
      const value = getContentValue(content, key);
      const ok = listKeys.includes(key) ? Array.isArray(value) && value.length > 0 : isContentEntry(value);
      if (!ok) missing.push(`${key} (${page})`);
    }
  }
  if (missing.length > 0) {
    throw new ConfigError(`Missing text key(s): ${missing.join(', ')}`);
  }
}
