// Sanity tests for the Content_Config loader and the page text key check (task 7.3).
// Property tests are task 7.5; unit tests on the final drafts are task 7.6.
// Requirements 11.3, 13.2, 25.4, 25.7, 26.2, 26.3, 26.4.
import { describe, it, expect } from 'vitest';
import {
  loadContentConfig,
  validateContentConfig,
  collectEntries,
  assertContentStatuses,
  countDrafts,
} from '../../src/config/content.js';
import { loadPlaceholderConfig } from '../../src/config/placeholders.js';
import {
  PAGE_TEXT_KEYS,
  assertContentKeys,
  helpBlockTextKeys,
  pageTextKeysFor,
} from '../../src/content/pageTextKeys.js';
import { ConfigError } from '../../src/errors.js';

const content = await loadContentConfig();
const clone = () => structuredClone(content);

function errorOf(fn) {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return undefined;
}

describe('default config/content.json skeleton', () => {
  it('loads and passes assertContentStatuses and assertContentKeys', async () => {
    expect(() => assertContentStatuses(content)).not.toThrow();
    expect(() => assertContentKeys(content, PAGE_TEXT_KEYS)).not.toThrow();
  });

  it('holds every key referenced by the helpBlocks of config/placeholders.json', async () => {
    const placeholders = await loadPlaceholderConfig({ content });
    const { keys } = helpBlockTextKeys(placeholders.helpBlocks);
    expect(keys.every((key) => PAGE_TEXT_KEYS['ayuda.html'].includes(key))).toBe(true);
    const { pageTextKeys, listKeys } = pageTextKeysFor(placeholders);
    expect(() => assertContentKeys(content, pageTextKeys, { listKeys })).not.toThrow();
  });

  it('counts every entry as a draft', () => {
    expect(countDrafts(content)).toBe(collectEntries(content).length);
    expect(countDrafts(content)).toBeGreaterThan(0);
  });
});

describe('collectEntries / assertContentStatuses / countDrafts', () => {
  it('reports keys of entries inside lists and nested objects', () => {
    const keys = collectEntries(content).map((e) => e.key);
    expect(keys).toContain('faq[0].question');
    expect(keys).toContain('manada.siguesInteresado.text');
    expect(keys).toContain('help.dona.material.items[0]');
  });

  it('names every entry with a missing or unknown status', () => {
    const c = clone();
    delete c.home.cta.status;
    c.faq[1].answer.status = 'listo';
    const error = errorOf(() => assertContentStatuses(c));
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.message).toContain('home.cta');
    expect(error.message).toContain('faq[1].answer');
  });

  it('counts only borrador entries', () => {
    const c = clone();
    c.home.headline.status = 'revisado';
    expect(countDrafts(c)).toBe(countDrafts(content) - 1);
  });
});

describe('assertContentKeys', () => {
  it('names every missing key with its page in one error', () => {
    const c = clone();
    delete c.home.headline;
    delete c.help.acoge.text;
    delete c.footer.text;
    c.manada.teUnes.requirements = [];
    const error = errorOf(() => assertContentKeys(c));
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.message).toContain('home.headline (index.html)');
    expect(error.message).toContain('help.acoge.text (ayuda.html)');
    expect(error.message).toContain('footer.text (layout)');
    expect(error.message).toContain('manada.teUnes.requirements (manada.html)');
  });
});

describe('FAQ and adoption steps schema', () => {
  it.each([
    ['faq', (c) => (c.faq = [])],
    ['faq[2].question', (c) => (c.faq[2].question.text = '  ')],
    ['faq[0].answer', (c) => delete c.faq[0].answer],
    ['faq[0].links[0].label', (c) => (c.faq[0].links = [{ label: '', url: 'https://example.org' }])],
    ['adoptionSteps', (c) => (c.adoptionSteps = [])],
    ['adoptionSteps', (c) => (c.adoptionSteps = Array(6).fill(c.adoptionSteps[0]))],
    ['adoptionSteps[0].description', (c) => delete c.adoptionSteps[0].description],
  ])('rejects invalid %s', (field, mutate) => {
    const c = clone();
    mutate(c);
    const error = errorOf(() => validateContentConfig(c));
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.message).toContain(field);
  });

  it('rejects a non-https FAQ link through assertConfigUrls', async () => {
    const c = clone();
    c.faq[3].links = [{ label: 'Ayuntamiento', url: 'http://example.org' }];
    expect(() => validateContentConfig(c)).not.toThrow();
    await expect(loadPlaceholderConfig({ content: c })).rejects.toThrow('faq[3].links[0].url');
  });
});
