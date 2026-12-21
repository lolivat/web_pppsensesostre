// Unit tests for the Placeholder_Config schema and loader (task 7.2).
// Requirements 7.2, 7.5, 7.6, 9.2, 12.2, 14.2, 14.6, 14.12, 14.13, 14.16, 14.21, 14.25, 14.31, 14.32, 18.5.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  validatePlaceholderConfig,
  loadPlaceholderConfig,
  DEFAULT_PLACEHOLDERS_PATH,
  NAV_LABEL_KEYS,
} from '../../src/config/placeholders.js';
import { ConfigError } from '../../src/errors.js';

const DEFAULT_CONFIG = JSON.parse(readFileSync(DEFAULT_PLACEHOLDERS_PATH, 'utf8'));
const ADOPTION_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSeNMTdeKhqDPrkiwBxdttGKsJVA_0pEEgzQ3N3pS_KOaM0PUA/viewform?c=0&w=1&pli=1';
const VOLUNTEER_FORM_URL = 'https://forms.gle/1dnnH9YYvGz8Ch7y8';
const WISHLIST_URL = 'https://www.amazon.es/hz/wishlist/ls/1NMRGCHD5OHNP/ref=hz_ls_biz_ex';

/** Deep clone of the default config, optionally mutated. */
function configWith(mutate = () => {}) {
  const config = structuredClone(DEFAULT_CONFIG);
  mutate(config);
  return config;
}

/** Asserts validation fails with a ConfigError whose message contains `field`. */
function expectRejected(config, field) {
  let error;
  try {
    validatePlaceholderConfig(config);
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(ConfigError);
  expect(error.message).toContain(field);
}

const blockIndex = (titleKey) => DEFAULT_CONFIG.helpBlocks.findIndex((b) => b.titleKey === titleKey);

describe('default Placeholder_Config', () => {
  it('loads successfully from the default path, including the placeholder IBAN', async () => {
    const config = await loadPlaceholderConfig();
    expect(config.donations.bank.iban.toLowerCase()).toContain('placeholder');
    expect(() => validatePlaceholderConfig(configWith())).not.toThrow();
  });

  it('has the default navigation labels', () => {
    expect(NAV_LABEL_KEYS.map((key) => DEFAULT_CONFIG.navLabels[key])).toEqual([
      'Las personas',
      'Nuestros peludos',
      'Adóptame',
      'Ayúdanos',
      'FAQ',
    ]);
  });

  it('holds the real adoption form, volunteer form and wish list URLs', () => {
    expect(DEFAULT_CONFIG.forms.adoption).toBe(ADOPTION_FORM_URL);
    expect(DEFAULT_CONFIG.forms.volunteer).toBe(VOLUNTEER_FORM_URL);
    expect(DEFAULT_CONFIG.amazonWishlist.url).toBe(WISHLIST_URL);
  });

  it('orders the help blocks Acoge, Adopta, Dona (bizum, bank, material), Merch, wish list, Ven a ayudar', () => {
    expect(DEFAULT_CONFIG.helpBlocks.map((b) => b.titleKey)).toEqual([
      'help.acoge.title',
      'help.adopta.title',
      'help.dona.title',
      'help.merch.title',
      'help.wishlist.title',
      'help.venAAyudar.title',
    ]);
    expect(DEFAULT_CONFIG.helpBlocks.map((b) => b.type)).toEqual([
      'acoge',
      'links',
      'donate',
      'merch',
      'links',
      'links',
    ]);
    const dona = DEFAULT_CONFIG.helpBlocks[2];
    expect(dona.subBlocks.map((s) => s.type)).toEqual(['bizum', 'bank', 'material']);
    expect(DEFAULT_CONFIG.helpBlocks[4].links[0].urlFrom).toBe('amazonWishlist.url');
    expect(DEFAULT_CONFIG.helpBlocks[5].links[0].urlFrom).toBe('forms.volunteer');
  });
});

describe('required fields', () => {
  it.each([
    ['navLabels', (c) => delete c.navLabels],
    ['navLabels.faq', (c) => delete c.navLabels.faq],
    ['contact.email', (c) => delete c.contact.email],
    ['instagram', (c) => delete c.instagram],
    ['tiktok.url', (c) => delete c.tiktok.url],
    ['forms.adoption', (c) => delete c.forms.adoption],
    ['forms.foster', (c) => delete c.forms.foster],
    ['forms.volunteer', (c) => delete c.forms.volunteer],
    ['amazonWishlist.url', (c) => delete c.amazonWishlist.url],
    ['helpBlocks', (c) => delete c.helpBlocks],
    ['donations.bank.beneficiary', (c) => delete c.donations.bank.beneficiary],
    ['logoPath', (c) => delete c.logoPath],
  ])('rejects a config missing %s', (field, mutate) => {
    expectRejected(configWith(mutate), field);
  });

  it.each([
    ['contact.adoption.to', (c) => delete c.contact.adoption.to],
    ['contact.adoption.to', (c) => (c.contact.adoption.to = [])],
    ['contact.adoption.bcc', (c) => delete c.contact.adoption.bcc],
    ['contact.adoption.bcc', (c) => (c.contact.adoption.bcc = [])],
  ])('rejects a missing or empty %s', (field, mutate) => {
    expectRejected(configWith(mutate), field);
  });
});

describe('URL policy', () => {
  const merch = blockIndex('help.merch.title');

  it.each([
    ['tiktok.url', (c) => (c.tiktok.url = 'http://www.tiktok.com/@ppp')],
    ['instagram.url', (c) => (c.instagram.url = 'javascript:alert(1)')],
    [`helpBlocks[${merch}].links[1].url`, (c) => (c.helpBlocks[merch].links[1].url = 'http://example.org/tote')],
    ['forms.volunteer', (c) => (c.forms.volunteer = 'http://forms.gle/1dnnH9YYvGz8Ch7y8')],
    ['amazonWishlist.url', (c) => (c.amazonWishlist.url = 'data:text/html,hi')],
  ])('rejects a non-https URL in %s', (field, mutate) => {
    expectRejected(configWith(mutate), field);
  });
});

describe('help block links', () => {
  const adopta = blockIndex('help.adopta.title');

  it('rejects an invalid page value, naming the field', () => {
    expectRejected(
      configWith((c) => (c.helpBlocks[adopta].links[0].page = '../secret.html')),
      `helpBlocks[${adopta}].links[0].page`,
    );
  });

  it('rejects a link with both url and page', () => {
    expectRejected(
      configWith((c) => (c.helpBlocks[adopta].links[0].url = 'https://example.org/x')),
      `helpBlocks[${adopta}].links[0]`,
    );
  });
});

describe('donations.bizum', () => {
  it.each(['identifier', 'concept'])('requires %s', (key) => {
    expectRejected(
      configWith((c) => delete c.donations.bizum[key]),
      `donations.bizum.${key}`,
    );
  });

  it('accepts a missing url', () => {
    expect(() => validatePlaceholderConfig(configWith((c) => delete c.donations.bizum.url))).not.toThrow();
  });

  it('accepts an empty url', () => {
    expect(() => validatePlaceholderConfig(configWith((c) => (c.donations.bizum.url = '')))).not.toThrow();
  });

  it('rejects a non-https url, naming donations.bizum.url', () => {
    expectRejected(
      configWith((c) => (c.donations.bizum.url = 'http://example.org/bizum')),
      'donations.bizum.url',
    );
  });
});

describe('donations.bank.iban', () => {
  it('rejects an invalid non-placeholder IBAN, naming donations.bank.iban', () => {
    expectRejected(
      configWith((c) => (c.donations.bank.iban = 'ES00 1234 5678 9012 3456 7890')),
      'donations.bank.iban',
    );
  });

  it('accepts a valid IBAN', () => {
    expect(() =>
      validatePlaceholderConfig(configWith((c) => (c.donations.bank.iban = 'ES91 2100 0418 4502 0005 1332'))),
    ).not.toThrow();
  });
});

describe('volunteerGrid flag (owner decisions D2, D13)', () => {
  it('is on in the committed config (D13)', () => {
    expect(JSON.parse(readFileSync(new URL('../../config/placeholders.json', import.meta.url), 'utf8')).volunteerGrid.enabled).toBe(true); // owner confirmed written consent on 2026-12-21
  });

  it('is optional and must be a boolean when present', () => {
    expect(() => validatePlaceholderConfig(configWith((c) => delete c.volunteerGrid))).not.toThrow();
    expect(() => validatePlaceholderConfig(configWith((c) => (c.volunteerGrid = { enabled: 'yes' })))).toThrow(ConfigError);
  });
});
