// Property-based tests for the URL policy (src/security/urlPolicy.js).
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { ConfigError } from '../../src/errors.js';
import {
  isAllowedHttpsUrl,
  parseInstagramPostUrl,
  parseGoogleFormUrl,
  assertConfigUrls,
  isInternalPageLink,
  INTERNAL_PAGES,
} from '../../src/security/urlPolicy.js';

const RUNS = { numRuns: 200 };

// ---------------------------------------------------------------------------
// Shared generators
// ---------------------------------------------------------------------------

/** Absolute https URLs without credentials (may include path, query and fragment). */
const httpsUrlArb = fc.webUrl({
  validSchemes: ['https'],
  withQueryParameters: true,
  withFragments: true,
});

/** Strips the "https://" prefix of a generated https URL. */
const afterScheme = (url) => url.slice('https://'.length);

/** URLs the policy must reject: other schemes, no scheme, credentials, script/data payloads. */
const rejectedUrlArb = fc.oneof(
  fc
    .tuple(fc.constantFrom('http://', 'ftp://', 'file://', 'ws://', 'wss://', '//', ''), httpsUrlArb)
    .map(([prefix, url]) => prefix + afterScheme(url)),
  fc
    .tuple(fc.constantFrom('javascript:', 'JavaScript:', 'data:', 'data:text/html,', 'vbscript:'), fc.string())
    .map(([scheme, payload]) => scheme + payload),
  fc
    .tuple(fc.stringMatching(/^[a-z0-9]{0,8}(:[a-z0-9]{0,8})?$/), httpsUrlArb)
    .map(([userinfo, url]) => `https://${userinfo}@${afterScheme(url)}`),
);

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
      { question: { text: 'q' }, answer: { text: 'a' }, links: [] },
    ],
  };
}

// ---------------------------------------------------------------------------
// Property 29
// ---------------------------------------------------------------------------

const igHostArb = fc.constantFrom('instagram.com', 'www.instagram.com');
const igTypeArb = fc.constantFrom('p', 'reel', 'tv');
const igIdArb = fc.stringMatching(/^[A-Za-z0-9_-]{1,20}$/);
const igQueryArb = fc.option(fc.stringMatching(/^[A-Za-z0-9_=&.-]{0,20}$/), { nil: undefined });
const igPartsArb = fc.record({
  host: igHostArb,
  type: igTypeArb,
  id: igIdArb,
  slash: fc.boolean(),
  query: igQueryArb,
});

const buildIg = ({ scheme = 'https://', userinfo = '', host, port = '', type, id, slash, extra = '', query, hash = '' }) =>
  `${scheme}${userinfo}${host}${port}/${type}/${id}${slash ? '/' : ''}${extra}${query === undefined ? '' : `?${query}`}${hash}`;

/** One mutation that takes a valid Instagram post URL out of the allowed form. */
const igMutationArb = fc.oneof(
  fc.constantFrom('http://', 'ftp://', '//', '', 'javascript://').map((scheme) => ({ scheme })),
  fc
    .constantFrom(
      'm.instagram.com',
      'instagram.com.evil.com',
      'evilinstagram.com',
      'instagram.co',
      'instagr.am',
      'example.org',
      'www.instagram.com.',
    )
    .map((host) => ({ host })),
  fc.constantFrom('reels', 'explore', 'stories', 'P', 'TV', 'p2', 'tags').map((type) => ({ type })),
  fc
    .tuple(igIdArb, fc.constantFrom('.', '~', '!', '$', '%2F', '@', ':', '+', ','), igIdArb)
    .map(([a, bad, b]) => ({ id: a + bad + b })),
  fc.constant({ id: '' }),
  igIdArb.map((seg) => ({ slash: true, extra: seg })),
  igIdArb.map((frag) => ({ hash: `#${frag}` })),
  fc
    .integer({ min: 1, max: 65535 })
    .filter((p) => p !== 443)
    .map((p) => ({ port: `:${p}` })),
  fc.stringMatching(/^[a-z0-9]{0,6}(:[a-z0-9]{0,6})?$/).map((u) => ({ userinfo: `${u}@` })),
);

describe('Property 29 (security)', () => {
  // Feature: ppp-sense-sostre-website, Property 29: Instagram post URLs are accepted only in the exact allowed form
  // **Validates: Requirements 17.7, 17.8, 20.14**
  it('accepts every allowed-form post URL and builds the embed URL without the query', () => {
    fc.assert(
      fc.property(igPartsArb, (parts) => {
        const result = parseInstagramPostUrl(buildIg(parts));
        expect(result).toEqual({
          valid: true,
          embedUrl: `https://www.instagram.com/${parts.type}/${parts.id}/embed`,
        });
        expect(result.embedUrl).not.toContain('?');
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 29: Instagram post URLs are accepted only in the exact allowed form
  // **Validates: Requirements 17.7, 17.8, 20.14**
  it('rejects any URL that deviates from the allowed form in one part', () => {
    fc.assert(
      fc.property(igPartsArb, igMutationArb, (parts, mutation) => {
        expect(parseInstagramPostUrl(buildIg({ ...parts, ...mutation }))).toEqual({ valid: false });
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 29: Instagram post URLs are accepted only in the exact allowed form
  // **Validates: Requirements 17.7, 17.8, 20.14**
  it('for arbitrary input, a valid result always has the fixed embed URL shape', () => {
    const inputArb = fc.oneof(
      fc.string(),
      fc.string().map((s) => `https://www.instagram.com/${s}`),
      fc.string().map((s) => `https://instagram.com/p/${s}`),
      fc.anything(),
    );
    fc.assert(
      fc.property(inputArb, (value) => {
        const result = parseInstagramPostUrl(value);
        if (result.valid) {
          expect(result.embedUrl).toMatch(/^https:\/\/www\.instagram\.com\/(p|reel|tv)\/[A-Za-z0-9_-]+\/embed$/);
        } else {
          expect(result).toEqual({ valid: false });
        }
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------------------
// Property 30
// ---------------------------------------------------------------------------

describe('Property 30 (security)', () => {
  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 13.5, 14.25, 20.5, 20.23**
  it('accepts absolute https URLs without credentials', () => {
    fc.assert(
      fc.property(httpsUrlArb, (url) => {
        expect(isAllowedHttpsUrl(url)).toBe(true);
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 13.5, 14.25, 20.5, 20.23**
  it('rejects other schemes, scheme-less values and embedded credentials', () => {
    fc.assert(
      fc.property(rejectedUrlArb, (value) => {
        expect(isAllowedHttpsUrl(value)).toBe(false);
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 13.5, 14.25, 20.5, 20.23**
  it('for arbitrary input, true implies an https URL with a host and no credentials', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.string().map((s) => `https://${s}`), fc.anything()), (value) => {
        if (isAllowedHttpsUrl(value)) {
          const url = new URL(value);
          expect(url.protocol).toBe('https:');
          expect(url.hostname).not.toBe('');
          expect(url.username).toBe('');
          expect(url.password).toBe('');
        }
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 13.5, 14.25, 20.5, 20.23**
  it('assertConfigUrls names the top-level field holding a rejected URL', () => {
    const fields = [
      ['instagram.url', (c, v) => { c.instagram.url = v; }],
      ['tiktok.url', (c, v) => { c.tiktok.url = v; }],
      ['forms.adoption', (c, v) => { c.forms.adoption = v; }],
      ['forms.volunteer', (c, v) => { c.forms.volunteer = v; }],
      ['forms.foster', (c, v) => { c.forms.foster = v; }],
      ['amazonWishlist.url', (c, v) => { c.amazonWishlist.url = v; }],
      ['donations.bizum.url', (c, v) => { c.donations.bizum.url = v; }],
    ];
    // Empty Bizum URL is allowed by design, so exclude it here.
    const badArb = rejectedUrlArb.filter((v) => v !== '');
    fc.assert(
      fc.property(fc.constantFrom(...fields), badArb, ([field, set], bad) => {
        const config = baseConfig();
        set(config, bad);
        expectFieldError(() => assertConfigUrls(config, baseContent()), field);
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 14.25, 20.5**
  it('assertConfigUrls names the Help_Block link field holding a rejected URL', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 }), rejectedUrlArb, (j, bad) => {
        const config = baseConfig();
        config.helpBlocks[3].links[j].url = bad;
        expectFieldError(() => assertConfigUrls(config, baseContent()), `helpBlocks[3].links[${j}].url`);
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 13.5, 20.5**
  it('assertConfigUrls names the FAQ link field holding a rejected URL', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 }), rejectedUrlArb, (i, bad) => {
        const content = baseContent();
        const j = content.faq[i].links.length;
        content.faq[i].links.push({ label: 'x', url: bad });
        expectFieldError(() => assertConfigUrls(baseConfig(), content), `faq[${i}].links[${j}].url`);
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 14.25, 20.5**
  it('assertConfigUrls accepts configs whose URL fields are all https', () => {
    fc.assert(
      fc.property(fc.array(httpsUrlArb, { minLength: 8, maxLength: 8 }), (urls) => {
        const config = baseConfig();
        const content = baseContent();
        [config.instagram.url, config.tiktok.url, config.forms.adoption, config.forms.volunteer] = urls;
        config.helpBlocks[3].links.forEach((link, j) => { link.url = urls[4 + j]; });
        content.faq[0].links.push({ label: 'x', url: urls[7] });
        expect(() => assertConfigUrls(config, content)).not.toThrow();
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------------------
// Google Form embedding (Property 30 extension)
// ---------------------------------------------------------------------------

const formPathArb = fc
  .array(fc.stringMatching(/^[A-Za-z0-9_-]{1,12}$/), { minLength: 1, maxLength: 4 })
  .map((segs) => `/forms/${segs.join('/')}`);
const formParamsArb = fc.uniqueArray(
  fc.tuple(fc.stringMatching(/^[a-z]{1,6}$/).filter((k) => k !== 'embedded'), fc.stringMatching(/^[A-Za-z0-9]{0,6}$/)),
  { maxLength: 4, selector: ([k]) => k },
);

describe('Property 30 extension: parseGoogleFormUrl (security)', () => {
  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 20.5, 20.23**
  it('accepts https://docs.google.com/forms/... and adds embedded=true keeping other parameters', () => {
    fc.assert(
      fc.property(formPathArb, formParamsArb, (path, params) => {
        const query = params.map(([k, v]) => `${k}=${v}`).join('&');
        const result = parseGoogleFormUrl(`https://docs.google.com${path}${query ? `?${query}` : ''}`);
        expect(result.valid).toBe(true);
        const embed = new URL(result.embedUrl);
        expect(embed.protocol).toBe('https:');
        expect(embed.hostname).toBe('docs.google.com');
        expect(embed.pathname).toBe(path);
        expect(embed.searchParams.get('embedded')).toBe('true');
        for (const [k, v] of params) expect(embed.searchParams.get(k)).toBe(v);
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 20.5, 20.23**
  it('rejects other hosts, schemes and paths', () => {
    const badHost = fc
      .tuple(
        fc.constantFrom(
          'forms.gle',
          'forms.google.com',
          'drive.google.com',
          'google.com',
          'docs.google.com.evil.com',
          'evil.com',
          'docs.google.co',
          'docs.google.com:8443',
        ),
        formPathArb,
      )
      .map(([host, path]) => `https://${host}${path}`);
    const badScheme = fc
      .tuple(fc.constantFrom('http://', 'ftp://', 'file://', '//', '', 'javascript://'), formPathArb)
      .map(([scheme, path]) => `${scheme}docs.google.com${path}`);
    const badPath = fc
      .tuple(
        fc.constantFrom('/', '/document/d/', '/spreadsheets/d/', '/formsx/', '/Forms/', '/form/', '/x/forms/'),
        fc.stringMatching(/^[A-Za-z0-9_-]{0,12}$/),
      )
      .map(([prefix, rest]) => `https://docs.google.com${prefix}${rest}`);
    const credentials = formPathArb.map((path) => `https://user@docs.google.com${path}`);
    fc.assert(
      fc.property(fc.oneof(badHost, badScheme, badPath, credentials), (value) => {
        expect(parseGoogleFormUrl(value)).toEqual({ valid: false });
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 20.5, 20.23**
  it('for arbitrary input, a valid result is always an https docs.google.com/forms URL', () => {
    const inputArb = fc.oneof(
      fc.string(),
      fc.string().map((s) => `https://docs.google.com/${s}`),
      fc.anything(),
    );
    fc.assert(
      fc.property(inputArb, (value) => {
        const result = parseGoogleFormUrl(value);
        if (result.valid) {
          const embed = new URL(result.embedUrl);
          expect(embed.protocol).toBe('https:');
          expect(embed.hostname).toBe('docs.google.com');
          expect(embed.pathname.startsWith('/forms/')).toBe(true);
        } else {
          expect(result).toEqual({ valid: false });
        }
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------------------
// Internal page links (Property 30 extension)
// ---------------------------------------------------------------------------

describe('Property 30 extension: isInternalPageLink (security)', () => {
  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 14.25, 20.5**
  it('accepts the six fixed page names', () => {
    expect(INTERNAL_PAGES).toHaveLength(6);
    fc.assert(
      fc.property(fc.constantFrom(...INTERNAL_PAGES), (page) => {
        expect(isInternalPageLink(page)).toBe(true);
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 14.25, 20.5**
  it('rejects arbitrary strings and non-strings', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.anything()), (value) => {
        expect(isInternalPageLink(value)).toBe(INTERNAL_PAGES.includes(value));
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 30: URL policy accepts only https URLs
  // **Validates: Requirements 14.25, 20.5**
  it('rejects paths, absolute URLs, query strings and other decorations of a page name', () => {
    const decorated = fc
      .tuple(
        fc.constantFrom(...INTERNAL_PAGES, 'x.html'),
        fc.string({ maxLength: 8 }),
        fc.constantFrom(
          (p) => `../${p}`,
          (p) => `./${p}`,
          (p) => `/${p}`,
          (p, s) => `${s}/${p}`,
          (p) => `https://example.org/${p}`,
          (p) => `https://${p}`,
          (p, s) => `${p}?${s}`,
          (p, s) => `${p}#${s}`,
          (p) => p.toUpperCase(),
          (p) => ` ${p}`,
          (p) => `${p} `,
          (p) => `javascript:${p}`,
        ),
      )
      .map(([page, s, decorate]) => decorate(page, s));
    fc.assert(
      fc.property(decorated, (value) => {
        expect(isInternalPageLink(value)).toBe(false);
      }),
      RUNS,
    );
  });
});
