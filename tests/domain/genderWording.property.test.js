// Property test for the gender-aware "Cuéntame más" button label.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { genderOf, moreInfoLabel, buildMoreInfoLink } from '../../src/domain/contactLinks.js';

const RUNS = { numRuns: 200 };

const FEMININE_LABEL = 'Cuéntame más de ella';
const MASCULINE_LABEL = 'Cuéntame más de él';

const ACCENTED = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };

/** One character of the canonical word, with random case and an optional accent. */
function charVariantArb(ch) {
  return fc
    .record({
      upper: fc.boolean(),
      accent: fc.constantFrom('none', 'combining', 'precomposed'),
    })
    .map(({ upper, accent }) => {
      let out = ch;
      if (accent === 'combining') out = `${ch}\u0301`;
      else if (accent === 'precomposed' && ACCENTED[ch]) out = ACCENTED[ch];
      return upper ? out.toUpperCase() : out;
    });
}

const whitespaceArb = fc
  .array(fc.constantFrom(' ', '\t', '\n', '\r', '\u00a0'), { maxLength: 4 })
  .map((chars) => chars.join(''));

/** Case, accent and leading/trailing whitespace variant of a canonical sex value. */
function sexVariantArb(word) {
  return fc
    .tuple(whitespaceArb, fc.tuple(...[...word].map(charVariantArb)), whitespaceArb)
    .map(([lead, chars, trail]) => `${lead}${chars.join('')}${trail}`);
}

/** Reference normalization for the oracle (NFD accent strip, trim, collapse spaces, lowercase). */
function normalize(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

const neutralSexArb = fc
  .oneof(
    fc.string(),
    fc.constantFrom('', 'desconocido', 'hembras', 'machos', 'mach o', 'hem bra', 'macho hembra', 'm', 'h'),
  )
  .filter((s) => !['hembra', 'macho'].includes(normalize(s)));

const nameArb = fc.string({ minLength: 1, maxLength: 30 });

const emailArb = fc.emailAddress();

describe('Feature: ppp-sense-sostre-website, Property 26: Gender wording follows the sex field', () => {
  // **Validates: Requirements 16.3, 16.4, 16.5**

  it('labels any variant of "hembra" with "Cuéntame más de ella"', () => {
    fc.assert(
      fc.property(sexVariantArb('hembra'), nameArb, (sex, name) => {
        expect(genderOf(sex)).toBe('feminine');
        expect(moreInfoLabel(sex, name)).toBe(FEMININE_LABEL);
      }),
      RUNS,
    );
  });

  it('labels any variant of "macho" with "Cuéntame más de él"', () => {
    fc.assert(
      fc.property(sexVariantArb('macho'), nameArb, (sex, name) => {
        expect(genderOf(sex)).toBe('masculine');
        expect(moreInfoLabel(sex, name)).toBe(MASCULINE_LABEL);
      }),
      RUNS,
    );
  });

  it('falls back to "Cuéntame más de {name}" for any other sex value, including non-strings', () => {
    const otherArb = fc.oneof(
      neutralSexArb,
      fc.constantFrom(undefined, null, 0, 1, true, {}, ['hembra']),
    );
    fc.assert(
      fc.property(otherArb, nameArb, (sex, name) => {
        expect(genderOf(sex)).toBe('neutral');
        expect(moreInfoLabel(sex, name)).toBe(`Cuéntame más de ${name}`);
      }),
      RUNS,
    );
  });

  it('gives the same label to every case, accent and whitespace variant of the same value', () => {
    const pairArb = fc
      .constantFrom('hembra', 'macho')
      .chain((word) => fc.tuple(sexVariantArb(word), sexVariantArb(word)));
    fc.assert(
      fc.property(pairArb, nameArb, ([a, b], name) => {
        expect(moreInfoLabel(a, name)).toBe(moreInfoLabel(b, name));
        expect(moreInfoLabel(a, name)).toBe(moreInfoLabel(normalize(a), name));
      }),
      RUNS,
    );
  });

  it('does not depend on the link recipients; the link is To Contact_Email only, with no bcc or cc', () => {
    const sexArb = fc.oneof(sexVariantArb('hembra'), sexVariantArb('macho'), neutralSexArb);
    fc.assert(
      fc.property(sexArb, nameArb, emailArb, emailArb, (sex, name, emailA, emailB) => {
        const label = moreInfoLabel(sex, name);
        const linkA = buildMoreInfoLink(emailA, name);
        const linkB = buildMoreInfoLink(emailB, name);
        // Label is computed from sex and name only, so it is identical whatever the recipient.
        expect(moreInfoLabel(sex, name)).toBe(label);
        for (const [link, email] of [
          [linkA, emailA],
          [linkB, emailB],
        ]) {
          const [target, query] = link.slice('mailto:'.length).split('?');
          expect(decodeURIComponent(target)).toBe(email);
          const params = new URLSearchParams(query);
          expect([...params.keys()]).toEqual(['subject']);
          expect(link).not.toMatch(/[?&](bcc|cc)=/i);
        }
      }),
      RUNS,
    );
  });
});
