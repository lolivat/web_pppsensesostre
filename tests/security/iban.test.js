import { describe, it, expect } from 'vitest';
import { normalizeIban, isPlaceholderIban, isValidIban, assertBankConfig } from '../../src/security/iban.js';
import { ConfigError } from '../../src/errors.js';

const VALID_ES = 'ES9121000418450200051332';
const bank = (iban) => ({ donations: { bank: { iban } } });

describe('normalizeIban', () => {
  it('removes spaces and upper-cases', () => {
    expect(normalizeIban(' es91 2100 0418 4502 0005 1332 ')).toBe(VALID_ES);
  });
  it('returns an empty string for non-strings', () => {
    expect(normalizeIban(undefined)).toBe('');
  });
});

describe('isPlaceholderIban', () => {
  it('detects "placeholder" case-insensitively', () => {
    expect(isPlaceholderIban('ES00 PLACEHOLDER')).toBe(true);
    expect(isPlaceholderIban('iban-placeholder')).toBe(true);
    expect(isPlaceholderIban(VALID_ES)).toBe(false);
    expect(isPlaceholderIban(null)).toBe(false);
  });
});

describe('isValidIban', () => {
  it('accepts valid IBANs with spaces and lower case', () => {
    expect(isValidIban(VALID_ES)).toBe(true);
    expect(isValidIban('es91 2100 0418 4502 0005 1332')).toBe(true);
    expect(isValidIban('GB82 WEST 1234 5698 7654 32')).toBe(true);
  });
  it('rejects a corrupted digit (checksum)', () => {
    expect(isValidIban('ES9121000418450200051333')).toBe(false);
  });
  it('rejects ES with wrong length or letters in the BBAN', () => {
    expect(isValidIban('ES912100041845020005133')).toBe(false);
    expect(isValidIban('ES91210004184502000513321')).toBe(false);
    expect(isValidIban('ES91A1000418450200051332')).toBe(false);
  });
  it('rejects malformed values', () => {
    expect(isValidIban('')).toBe(false);
    expect(isValidIban('not an iban')).toBe(false);
    expect(isValidIban(12345)).toBe(false);
  });
});

describe('assertBankConfig', () => {
  it('accepts a placeholder without checksum', () => {
    expect(() => assertBankConfig(bank('ES00 0000 placeholder'))).not.toThrow();
  });
  it('accepts a valid IBAN', () => {
    expect(() => assertBankConfig(bank('ES91 2100 0418 4502 0005 1332'))).not.toThrow();
  });
  it('throws ConfigError naming donations.bank.iban for an invalid IBAN', () => {
    expect(() => assertBankConfig(bank('ES9121000418450200051333'))).toThrow(ConfigError);
    expect(() => assertBankConfig(bank('ES9121000418450200051333'))).toThrow(/donations\.bank\.iban/);
  });
  it('throws when the IBAN is missing', () => {
    expect(() => assertBankConfig({})).toThrow(/donations\.bank\.iban/);
  });
});
