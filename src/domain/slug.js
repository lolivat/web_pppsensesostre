// Dog_Slug generator (Requirements 15.1, 15.2): URL-safe, deterministic and unique per dog.

import { normalizeName } from '../matching/normalizeName.js';

/** Slug used when a name has no character in [a-z0-9] after normalization. */
export const FALLBACK_SLUG = 'perro';

/**
 * Derives a slug from a dog name: normalizeName, replace every run of characters outside
 * [a-z0-9] with '-', trim leading and trailing '-'. An empty result falls back to 'perro'.
 *
 * "Roïbos" -> "roibos"; "  Luna  Blanca " -> "luna-blanca"; "¡¿?!" -> "perro".
 *
 * @param {unknown} name Dog name.
 * @returns {string} Slug matching ^[a-z0-9]+(-[a-z0-9]+)*$.
 */
export function slugify(name) {
  const slug = normalizeName(name)
    // Lowercasing can introduce combining marks (for example "İ" -> "i" + U+0307); strip them again.
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug === '' ? FALLBACK_SLUG : slug;
}

/**
 * Assigns a unique slug to each name, preserving input order. The first occurrence of a base
 * slug keeps it; later occurrences get '-2', '-3', ... The suffix skips any value that is the
 * natural slug of another name (so ["Luna", "Luna", "Luna 2"] gives ["luna", "luna-3", "luna-2"])
 * or that is already assigned, so the result is always unique.
 *
 * @param {unknown[]} names Dog names.
 * @returns {string[]} Slugs, same length and order as names, all distinct.
 */
export function assignSlugs(names) {
  const bases = Array.from(names ?? [], (name) => slugify(name));
  const natural = new Set(bases);
  const used = new Set();
  const result = new Array(bases.length);

  // First pass: the first occurrence of each base slug keeps it.
  bases.forEach((base, index) => {
    if (!used.has(base)) {
      used.add(base);
      result[index] = base;
    }
  });

  // Second pass: repeated slugs get the lowest free suffix that is not a natural slug.
  bases.forEach((base, index) => {
    if (result[index] !== undefined) return;
    let n = 2;
    let candidate = `${base}-${n}`;
    while (used.has(candidate) || natural.has(candidate)) {
      n += 1;
      candidate = `${base}-${n}`;
    }
    used.add(candidate);
    result[index] = candidate;
  });

  return result;
}
