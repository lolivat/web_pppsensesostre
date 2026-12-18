import { describe, it, expect } from 'vitest';
import { slugify, assignSlugs, FALLBACK_SLUG } from '../../src/domain/slug.js';

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe('slugify', () => {
  it('strips accents and lowercases', () => {
    expect(slugify('Roïbos')).toBe('roibos');
    expect(slugify('ÑANDÚ')).toBe('nandu');
  });

  it('turns runs of other characters into a single hyphen and trims hyphens', () => {
    expect(slugify('  Luna   Blanca ')).toBe('luna-blanca');
    expect(slugify("--Max & O'Malley!!")).toBe('max-o-malley');
    expect(slugify('Toby 2')).toBe('toby-2');
  });

  it('falls back to "perro" when nothing usable remains', () => {
    expect(FALLBACK_SLUG).toBe('perro');
    expect(slugify('')).toBe('perro');
    expect(slugify('¡¿?! ')).toBe('perro');
    expect(slugify('🐶')).toBe('perro');
    expect(slugify(null)).toBe('perro');
  });

  it('gives the same slug for case, accent and whitespace variants', () => {
    expect(slugify('İris')).toBe(slugify('iris'));
    expect(slugify(' JOSÉ  luis')).toBe(slugify('jose luis'));
  });
});

describe('assignSlugs', () => {
  it('keeps order and suffixes duplicates with -2, -3', () => {
    expect(assignSlugs(['Luna', 'Max', 'luna', 'LÚNA'])).toEqual(['luna', 'max', 'luna-2', 'luna-3']);
  });

  it('suffixes repeated fallbacks', () => {
    expect(assignSlugs(['???', '!!!'])).toEqual(['perro', 'perro-2']);
  });

  it('never collides a generated suffix with a natural slug', () => {
    expect(assignSlugs(['Luna', 'Luna', 'Luna 2'])).toEqual(['luna', 'luna-3', 'luna-2']);
    expect(assignSlugs(['Luna 2', 'Luna', 'Luna'])).toEqual(['luna-2', 'luna', 'luna-3']);
    const tricky = assignSlugs(['Luna', 'Luna 2', 'Luna', 'Luna-2', 'Luna 2 2', 'Luna']);
    expect(new Set(tricky).size).toBe(tricky.length);
    tricky.forEach((slug) => expect(slug).toMatch(SLUG_PATTERN));
  });

  it('is deterministic and handles an empty list', () => {
    const names = ['Roïbos', 'roibos', 'Toby', 'toby 2'];
    expect(assignSlugs(names)).toEqual(assignSlugs([...names]));
    expect(assignSlugs([])).toEqual([]);
  });
});
