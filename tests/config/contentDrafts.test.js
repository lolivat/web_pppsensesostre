// Unit tests for the initial drafts in the default config/content.json (task 7.6).
// Requirements 14.15, 14.23, 14.24, 25.5, 26.1, 26.7.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, it, expect } from 'vitest';
import {
  loadContentConfig,
  collectEntries,
  assertContentStatuses,
  countDrafts,
} from '../../src/config/content.js';
import { DEFAULT_PLACEHOLDERS_PATH } from '../../src/config/placeholders.js';
import { PAGE_TEXT_KEYS, assertContentKeys, pageTextKeysFor } from '../../src/content/pageTextKeys.js';
import { resolveTextKey } from '../../src/render/text.js';

const PLACEHOLDERS = JSON.parse(readFileSync(DEFAULT_PLACEHOLDERS_PATH, 'utf8'));

const FAQ_QUESTIONS = [
  '¿Qué significa PPP?',
  '¿Qué licencia necesito para adoptar un PPP?',
  '¿Qué exige la ley a quien convive con un PPP?',
  'Consejos para convivir con un PPP',
];

const MAX_HEADLINE = 90;
const MAX_FAQ_ANSWER = 900;
const MAX_PARAGRAPH = 400;

/** Length in characters (code points), so accented letters and ¿ ¡ count as one. */
const charLength = (text) => [...text].length;

/** Text of the Content_Entry at `key`. */
const textAt = (content, key) => resolveTextKey(content, key).text;

/** titleKey of the first help block matching `predicate` in the default Placeholder_Config. */
function helpTitleKey(predicate) {
  const block = PLACEHOLDERS.helpBlocks.find(predicate);
  expect(block, 'help block not found in config/placeholders.json').toBeDefined();
  return block.titleKey;
}

describe('default config/content.json drafts', () => {
  let content;
  beforeAll(async () => {
    content = await loadContentConfig();
  });

  it('defines every page text key (static and from the default helpBlocks)', () => {
    expect(() => assertContentKeys(content)).not.toThrow();
    const { pageTextKeys, listKeys } = pageTextKeysFor(PLACEHOLDERS);
    expect(() => assertContentKeys(content, pageTextKeys, { listKeys })).not.toThrow();
    expect(Object.keys(pageTextKeys)).toEqual(Object.keys(PAGE_TEXT_KEYS));
  });

  it('has a valid Draft_Status on every entry, and every entry is "borrador"', () => {
    expect(() => assertContentStatuses(content)).not.toThrow();
    const entries = collectEntries(content);
    expect(entries.length).toBeGreaterThan(0);
    const notDraft = entries.filter((entry) => entry.status !== 'borrador').map((entry) => entry.key);
    expect(notDraft).toEqual([]);
  });

  it('countDrafts is greater than 0 and equals the number of entries', () => {
    const drafts = countDrafts(content);
    expect(drafts).toBeGreaterThan(0);
    expect(drafts).toBe(collectEntries(content).length);
  });

  it('contains the four FAQ_Entries in order, each with a non-empty answer', () => {
    expect(content.faq.map((item) => item.question.text)).toEqual(FAQ_QUESTIONS);
    for (const item of content.faq) expect(item.answer.text.trim()).not.toBe('');
  });

  it('keeps the headline within 90 characters', () => {
    expect(charLength(textAt(content, 'home.headline'))).toBeLessThanOrEqual(MAX_HEADLINE);
  });

  it('keeps every FAQ answer within 900 characters and every other text within 400', () => {
    const tooLong = [];
    for (const { key } of collectEntries(content)) {
      if (key === 'home.headline') continue;
      const limit = /^faq\[\d+\]\.answer$/.test(key) ? MAX_FAQ_ANSWER : MAX_PARAGRAPH;
      const length = charLength(textAt(content, key));
      if (length > limit) tooLong.push(`${key} (${length} > ${limit})`);
    }
    expect(tooLong).toEqual([]);
  });

  it('uses the required titles for the merch, wish list and Ven a ayudar blocks', () => {
    const merchKey = helpTitleKey((block) => block.type === 'merch');
    const wishlistKey = helpTitleKey((block) =>
      (block.links ?? []).some((link) => link.urlFrom === 'amazonWishlist.url'),
    );
    const venKey = helpTitleKey((block) => (block.links ?? []).some((link) => link.urlFrom === 'forms.volunteer'));

    expect(textAt(content, merchKey)).toBe('Llévate nuestro merch');
    expect(textAt(content, wishlistKey)).toBe('Lista de deseos de Animals Sense Sostre');
    expect(textAt(content, venKey)).toBe('Ven a ayudar');
  });
});
