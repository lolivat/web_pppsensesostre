// Feature: ppp-sense-sostre-website, Property 42: IBAN validation accepts only valid IBANs and placeholders
// **Validates: Requirements 14.21, 14.22**
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { isValidIban, assertBankConfig } from '../../src/security/iban.js';
import { ConfigError } from '../../src/errors.js';

const RUNS = { numRuns: 200 };
const FIELD = 'donations.bank.iban';
const bank = (iban) => ({ donations: { bank: { iban } } });

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';

// Independent reference: BigInt mod-97 over the rearranged, letter-expanded IBAN.
function refMod97(iban) {
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const numeric = [...rearranged]
    .map((c) => (c >= 'A' && c <= 'Z' ? String(c.charCodeAt(0) - 55) : c))
    .join('');
  return Number(BigInt(numeric) % 97n);
}

function refIsValid(value) {
  if (typeof value !== 'string') return false;
  const iban = value.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  if (iban.startsWith('ES') && !/^ES\d{22}$/.test(iban)) return false;
  return refMod97(iban) === 1;
}

/** Builds an IBAN with correct check digits for the given country and BBAN. */
function withCheckDigits(country, bban) {
  const check = 98 - refMod97(`${country}00${bban}`);
  return `${country}${String(check).padStart(2, '0')}${bban}`;
}

const chars = (alphabet, minLength, maxLength) =>
  fc
    .array(fc.constantFrom(...alphabet), { minLength, maxLength })
    .map((a) => a.join(''));

const nonEsCountry = chars(UPPER, 2, 2).filter((c) => c !== 'ES');
const genericValid = fc
  .tuple(nonEsCountry, chars(UPPER + DIGITS, 11, 30))
  .map(([c, b]) => withCheckDigits(c, b));
const esValid = chars(DIGITS, 20, 20).map((b) => withCheckDigits('ES', b));
const validIban = fc.oneof(genericValid, esValid);

/** Randomly inserts spaces and lower-cases characters without changing the normalized value. */
const formatted = (ibanArb) =>
  ibanArb.chain((iban) =>
    fc
      .array(fc.tuple(fc.boolean(), fc.constantFrom('', '', ' ', '  ')), {
        minLength: iban.length,
        maxLength: iban.length,
      })
      .map((flags) =>
        [...iban].map((ch, i) => (flags[i][0] ? ch.toLowerCase() : ch) + flags[i][1]).join(''),
      ),
  );

/** Replaces one digit of a valid IBAN by a different digit (breaks mod-97). */
const corruptedIban = validIban.chain((iban) => {
  const positions = [...iban].flatMap((c, i) => (DIGITS.includes(c) ? [i] : []));
  return fc
    .tuple(fc.constantFrom(...positions), fc.integer({ min: 1, max: 9 }))
    .map(([pos, delta]) => {
      const d = (Number(iban[pos]) + delta) % 10;
      return iban.slice(0, pos) + d + iban.slice(pos + 1);
    });
});

// Spanish IBANs with correct checksum but a wrong BBAN length (anything other than 20 digits).
const esWrongLength = fc
  .oneof(chars(DIGITS, 7, 19), chars(DIGITS, 21, 32))
  .map((b) => withCheckDigits('ES', b));
// Spanish IBANs with correct checksum and 20 BBAN characters including at least one letter.
const esNonDigit = fc
  .tuple(chars(DIGITS, 19, 19), fc.constantFrom(...UPPER), fc.nat(19))
  .map(([d, letter, pos]) => withCheckDigits('ES', d.slice(0, pos) + letter + d.slice(pos)));

const notPlaceholder = (s) => typeof s !== 'string' || !s.toLowerCase().includes('placeholder');

describe('Property 42: IBAN validation accepts only valid IBANs and placeholders', () => {
  it('isValidIban agrees with the reference definition for arbitrary strings', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.string({ unit: 'grapheme' }), validIban), (s) => {
        expect(isValidIban(s)).toBe(refIsValid(s));
      }),
      RUNS,
    );
  });

  it('accepts generated valid IBANs, with random spaces and lower case', () => {
    fc.assert(
      fc.property(formatted(validIban), (iban) => {
        expect(isValidIban(iban)).toBe(true);
        expect(() => assertBankConfig(bank(iban))).not.toThrow();
      }),
      RUNS,
    );
  });

  it('rejects valid IBANs with one changed digit', () => {
    fc.assert(
      fc.property(corruptedIban, (iban) => {
        expect(isValidIban(iban)).toBe(false);
      }),
      RUNS,
    );
  });

  it('rejects Spanish IBANs with wrong length or non-digit characters', () => {
    fc.assert(
      fc.property(fc.oneof(esWrongLength, esNonDigit), (iban) => {
        expect(isValidIban(iban)).toBe(false);
      }),
      RUNS,
    );
  });

  it('assertBankConfig accepts any value containing "placeholder" without checksum', () => {
    const placeholderWord = fc
      .array(fc.boolean(), { minLength: 11, maxLength: 11 })
      .map((flags) => [...'placeholder'].map((c, i) => (flags[i] ? c.toUpperCase() : c)).join(''));
    fc.assert(
      fc.property(fc.string(), placeholderWord, fc.string(), (pre, word, post) => {
        expect(() => assertBankConfig(bank(pre + word + post))).not.toThrow();
      }),
      RUNS,
    );
  });

  it('assertBankConfig throws a ConfigError naming donations.bank.iban for other invalid values', () => {
    const invalid = fc
      .oneof(
        corruptedIban,
        esWrongLength,
        esNonDigit,
        fc.string(),
        fc.constantFrom(undefined, null, 42, {}, []),
      )
      .filter((v) => notPlaceholder(v) && !refIsValid(v));
    fc.assert(
      fc.property(invalid, (value) => {
        let error;
        try {
          assertBankConfig(bank(value));
        } catch (e) {
          error = e;
        }
        expect(error).toBeInstanceOf(ConfigError);
        expect(error.message).toContain(FIELD);
      }),
      RUNS,
    );
  });
});
