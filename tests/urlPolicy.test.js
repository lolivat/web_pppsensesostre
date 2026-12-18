import { describe, it, expect } from 'vitest';
import { ConfigError } from '../src/errors.js';
import {
  isAllowedHttpsUrl,
  parseInstagramPostUrl,
  parseGoogleFormUrl,
  assertConfigUrls,
  isInternalPageLink,
} from '../src/security/urlPolicy.js';

function baseConfig() {
  return {
    instagram: { url: 'https://instagram.com/PLACEHOLDER', embedsEnabled: false },
    tiktok: { url: 'https://www.tiktok.com/@PLACEHOLDER' },
    forms: {
      adoption: 'https://docs.google.com/forms/d/e/1FAIpQLSe/viewform?c=0&w=1&pli=1',
      foster: 'https://forms.google.com/PLACEHOLDER_FOSTER',
      volunteer: 'https://forms.gle/1dnnH9YYvGz8Ch7y8',
    },
    amazonWishlist: { url: 'https://www.amazon.es/hz/wishlist/ls/1NMRGCHD5OHNP/ref=hz_ls_biz_ex' },
    helpBlocks: [
      { type: 'acoge', titleKey: 'a', links: [{ labelKey: 'x', urlFrom: 'forms.foster' }] },
      { type: 'links', titleKey: 'b', links: [{ labelKey: 'y', page: 'adopta.html' }] },
      { type: 'donate', titleKey: 'c', subBlocks: [{ type: 'bizum' }] },
      {
        type: 'merch',
        titleKey: 'd',
        links: [
          { label: 'Calendario', url: 'https://example.org/1' },
          { label: 'Tote bag', url: 'https://example.org/2' },
          { label: 'Sudadera', url: 'https://example.org/3' },
        ],
      },
      { type: 'links', titleKey: 'e', links: [{ label: 'Lista', urlFrom: 'amazonWishlist.url' }] },
      { type: 'links', titleKey: 'f', links: [{ label: 'Ven al refugio', urlFrom: 'forms.volunteer' }] },
    ],
    donations: {
      bizum: { url: 'https://example.org/PLACEHOLDER_BIZUM', identifier: '000', concept: 'Donativo' },
      bank: { iban: 'ES00 (placeholder)', beneficiary: 'B', concept: 'C' },
    },
    logoPath: 'assets/placeholder-logo.svg',
  };
}

function baseContent() {
  return {
    faq: [
      { question: { text: 'q' }, answer: { text: 'a' }, links: [] },
      { question: { text: 'q' }, answer: { text: 'a' }, links: [{ label: 'BOE', url: 'https://www.boe.es/' }] },
    ],
  };
}

function expectFieldError(fn, field) {
  let error;
  try {
    fn();
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(ConfigError);
  expect(error.message).toContain(field);
}

describe('isAllowedHttpsUrl', () => {
  it('accepts absolute https URLs', () => {
    expect(isAllowedHttpsUrl('https://example.org')).toBe(true);
    expect(isAllowedHttpsUrl('https://forms.gle/1dnnH9YYvGz8Ch7y8')).toBe(true);
    expect(isAllowedHttpsUrl('HTTPS://example.org/a?b=c#d')).toBe(true);
  });

  it('rejects other schemes, relative values, credentials and non-strings', () => {
    for (const value of [
      'http://example.org',
      'javascript:alert(1)',
      'data:text/html,hi',
      '//example.org',
      '/path',
      'example.org',
      'https://',
      'https://user:pass@example.org',
      'https://user@example.org',
      'https://@example.org',
      ' https://example.org',
      'https:\\\\evil.com',
      '',
      null,
      undefined,
      42,
    ]) {
      expect(isAllowedHttpsUrl(value), String(value)).toBe(false);
    }
  });
});

describe('parseInstagramPostUrl', () => {
  it('accepts /p/, /reel/ and /tv/ post URLs and builds the embed URL', () => {
    expect(parseInstagramPostUrl('https://www.instagram.com/p/AbC_1-2/')).toEqual({
      valid: true,
      embedUrl: 'https://www.instagram.com/p/AbC_1-2/embed',
    });
    expect(parseInstagramPostUrl('https://instagram.com/reel/XyZ?igsh=abc')).toEqual({
      valid: true,
      embedUrl: 'https://www.instagram.com/reel/XyZ/embed',
    });
    expect(parseInstagramPostUrl('https://instagram.com/tv/123').valid).toBe(true);
  });

  it('rejects profiles, other hosts, http and malformed ids', () => {
    for (const value of [
      'https://www.instagram.com/ppp_sense_sostre/',
      'https://www.instagram.com/p/',
      'https://www.instagram.com/p/a.b/',
      'https://www.instagram.com/p/abc/extra',
      'http://www.instagram.com/p/abc/',
      'https://evil.com/p/abc/',
      'https://instagram.com.evil.com/p/abc/',
      'not a url',
      '',
    ]) {
      expect(parseInstagramPostUrl(value), value).toEqual({ valid: false });
    }
  });
});

describe('parseGoogleFormUrl', () => {
  it('accepts docs.google.com/forms URLs and adds embedded=true keeping other parameters', () => {
    const result = parseGoogleFormUrl(
      'https://docs.google.com/forms/d/e/1FAIpQLSe/viewform?c=0&w=1&pli=1',
    );
    expect(result.valid).toBe(true);
    const embed = new URL(result.embedUrl);
    expect(embed.hostname).toBe('docs.google.com');
    expect(embed.pathname).toBe('/forms/d/e/1FAIpQLSe/viewform');
    expect(embed.searchParams.get('embedded')).toBe('true');
    expect(embed.searchParams.get('c')).toBe('0');
    expect(embed.searchParams.get('w')).toBe('1');
    expect(embed.searchParams.get('pli')).toBe('1');
  });

  it('rejects other hosts, paths and schemes', () => {
    for (const value of [
      'https://forms.gle/1dnnH9YYvGz8Ch7y8',
      'https://docs.google.com/document/d/abc',
      'http://docs.google.com/forms/d/abc',
      'https://docs.google.com.evil.com/forms/d/abc',
      'https://docs.google.com/formsx/abc',
    ]) {
      expect(parseGoogleFormUrl(value), value).toEqual({ valid: false });
    }
  });
});

describe('isInternalPageLink', () => {
  it('accepts only the fixed page file names', () => {
    for (const page of ['index.html', 'manada.html', 'perros.html', 'adopta.html', 'ayuda.html', 'faq.html']) {
      expect(isInternalPageLink(page)).toBe(true);
    }
    for (const value of [
      'dogs/luna.html',
      '../adopta.html',
      './adopta.html',
      '/adopta.html',
      'adopta.html?x=1',
      'adopta.html#top',
      'https://example.org/adopta.html',
      'javascript:alert(1)',
      'ADOPTA.HTML',
      'otra.html',
      '',
      null,
    ]) {
      expect(isInternalPageLink(value), String(value)).toBe(false);
    }
  });
});

describe('assertConfigUrls', () => {
  it('accepts the default-shaped configuration', () => {
    expect(() => assertConfigUrls(baseConfig(), baseContent())).not.toThrow();
  });

  it('accepts a missing or empty Bizum URL', () => {
    const omitted = baseConfig();
    delete omitted.donations.bizum.url;
    expect(() => assertConfigUrls(omitted, baseContent())).not.toThrow();
    const empty = baseConfig();
    empty.donations.bizum.url = '';
    expect(() => assertConfigUrls(empty, baseContent())).not.toThrow();
  });

  it('names the offending top-level field', () => {
    const cases = [
      ['donations.bizum.url', (c) => { c.donations.bizum.url = 'http://bizum.es'; }],
      ['tiktok.url', (c) => { c.tiktok.url = 'http://tiktok.com/@x'; }],
      ['instagram.url', (c) => { c.instagram.url = 'javascript:alert(1)'; }],
      ['forms.volunteer', (c) => { c.forms.volunteer = 'http://forms.gle/x'; }],
      ['forms.adoption', (c) => { c.forms.adoption = 'docs.google.com/forms/x'; }],
      ['forms.foster', (c) => { c.forms.foster = 'data:text/html,x'; }],
      ['amazonWishlist.url', (c) => { c.amazonWishlist.url = 'http://amazon.es/x'; }],
    ];
    for (const [field, mutate] of cases) {
      const config = baseConfig();
      mutate(config);
      expectFieldError(() => assertConfigUrls(config, baseContent()), field);
    }
  });

  it('names the offending Help_Block link field', () => {
    const config = baseConfig();
    config.helpBlocks[3].links[2].url = 'http://example.org/3';
    expectFieldError(() => assertConfigUrls(config, baseContent()), 'helpBlocks[3].links[2].url');
  });

  it('validates urlFrom links after resolving them', () => {
    const config = baseConfig();
    config.helpBlocks[0].links[0].urlFrom = 'forms.missing';
    expectFieldError(() => assertConfigUrls(config, baseContent()), 'helpBlocks[0].links[0].urlFrom');
  });

  it('names an invalid internal page link', () => {
    const config = baseConfig();
    config.helpBlocks[1].links[0].page = '../adopta.html';
    expectFieldError(() => assertConfigUrls(config, baseContent()), 'helpBlocks[1].links[0].page');
  });

  it('names the offending FAQ link field', () => {
    const content = baseContent();
    content.faq[1].links.push({ label: 'x', url: 'http://example.org' });
    expectFieldError(() => assertConfigUrls(baseConfig(), content), 'faq[1].links[1].url');
  });
});
