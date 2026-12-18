import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { slugify, assignSlugs } from '../../src/domain/slug.js';

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Names mixing plain letters, digits, accented letters, symbols, whitespace and symbol-only strings.
const nameChar = fc.constantFrom(
  ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
  ...'áéíóúàèïüñçÁÉÍÓÚÑÇ',
  ' ', '  ', '\t', '-', '_', "'", '!', '?', '¡', '¿', '&', '.', '/', '🐶', 'ß', 'ø',
);
const nameArb = fc.oneof(
  fc.array(nameChar, { maxLength: 15 }).map((chars) => chars.join('')),
  fc.constantFrom('Luna', 'luna', 'LÚNA', 'Luna 2', 'Luna-2', 'luna 3', '???', '', 'Perro', 'perro 2'),
  fc.string({ maxLength: 12 }),
);
// Some duplicates are forced by picking from a small pool.
const namesArb = fc.oneof(
  fc.array(nameArb, { maxLength: 25 }),
  fc
    .array(nameArb, { minLength: 1, maxLength: 5 })
    .chain((pool) => fc.array(fc.constantFrom(...pool), { maxLength: 25 })),
);

// Base names of ASCII letters/digits separated by spaces, with variants differing only in
// case, accents (combining marks) and whitespace.
const asciiWord = fc
  .array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), { minLength: 1, maxLength: 8 })
  .map((chars) => chars.join(''));
const baseNameArb = fc.array(asciiWord, { minLength: 1, maxLength: 4 });
const ACCENTS = ['\u0301', '\u0300', '\u0308', '\u0303', '\u0327', '\u0302'];

const variantArb = (words) =>
  fc
    .record({
      upper: fc.array(fc.boolean(), { minLength: 64, maxLength: 64 }),
      accents: fc.array(fc.option(fc.constantFrom(...ACCENTS), { nil: '' }), { minLength: 64, maxLength: 64 }),
      gaps: fc.array(fc.constantFrom(' ', '  ', '\t', ' \n '), { minLength: 5, maxLength: 5 }),
      lead: fc.constantFrom('', ' ', '  \t'),
      trail: fc.constantFrom('', ' ', '\n '),
    })
    .map(({ upper, accents, gaps, lead, trail }) => {
      let i = 0;
      const transformed = words.map((word) =>
        [...word]
          .map((ch) => {
            const k = i++ % 64;
            const c = upper[k] ? ch.toUpperCase() : ch;
            return /[a-z]/i.test(c) ? c + accents[k] : c;
          })
          .join(''),
      );
      const joined = transformed.reduce((acc, w, idx) => (idx === 0 ? w : acc + gaps[idx % gaps.length] + w), '');
      return (lead + joined + trail).normalize('NFC');
    });

describe('Feature: ppp-sense-sostre-website, Property 24: Slug generation is valid, deterministic and unique', () => {
  /** **Validates: Requirements 15.1, 15.2** */
  it('assignSlugs returns valid, distinct, deterministic slugs of the same length', () => {
    fc.assert(
      fc.property(namesArb, (names) => {
        const slugs = assignSlugs(names);
        expect(slugs).toHaveLength(names.length);
        slugs.forEach((slug) => expect(slug).toMatch(SLUG_PATTERN));
        expect(new Set(slugs).size).toBe(slugs.length);
        expect(assignSlugs([...names])).toEqual(slugs);
      }),
      { numRuns: 200 },
    );
  });

  /** **Validates: Requirements 15.1, 15.2** */
  it('slugify gives the same slug for case, accent and whitespace variants of a name', () => {
    fc.assert(
      fc.property(
        baseNameArb.chain((words) => fc.tuple(fc.constant(words), variantArb(words))),
        ([words, variant]) => {
          const base = words.join(' ');
          expect(slugify(variant)).toBe(slugify(base));
          expect(slugify(base)).toMatch(SLUG_PATTERN);
        },
      ),
      { numRuns: 200 },
    );
  });
});
