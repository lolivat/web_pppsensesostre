// Content_Config text access for the renderers (design component 12, Requirements 26.1, 26.5, 20.22).
// Renderers read section copy only through these functions. They return the escaped `text` of a
// Content_Entry; the Draft_Status ("borrador" / "revisado") is metadata and is never rendered.

import { ConfigError } from '../errors.js';
import { escapeHtml } from './escape.js';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isEntry = (value) => isObject(value) && typeof value.text === 'string';

/**
 * Resolves a text key against the Content_Config. Keys are dot paths with optional list indexes,
 * for example `home.headline`, `adoptionSteps[2].title` or `help.dona.material.items[0]`.
 * @param {unknown} content
 * @param {string} key
 * @returns {unknown} The value, or undefined when any step is missing.
 */
export function resolveTextKey(content, key) {
  let current = content;
  for (const part of String(key).split('.')) {
    const match = /^([^[\]]+)((?:\[\d+\])*)$/.exec(part);
    if (!match) return undefined;
    const [, prop, indexes] = match;
    if (!isObject(current) || !Object.hasOwn(current, prop)) return undefined;
    current = current[prop];
    for (const [, index] of indexes.matchAll(/\[(\d+)\]/g)) {
      if (!Array.isArray(current) || Number(index) >= current.length) return undefined;
      current = current[Number(index)];
    }
  }
  return current;
}

/**
 * Escaped text of the Content_Entry at `key`. Throws ConfigError naming the key when it is missing.
 * @param {unknown} content
 * @param {string} key
 * @returns {string}
 */
export function t(content, key) {
  const entry = resolveTextKey(content, key);
  if (!isEntry(entry)) {
    throw new ConfigError(`Missing text key: ${key}`);
  }
  return escapeHtml(entry.text);
}

/**
 * Number of items of a list-valued text key (for example `adoptionSteps`, `faq`,
 * `help.dona.material.items`). Throws ConfigError naming the key when it is not a non-empty list.
 * @param {unknown} content
 * @param {string} key
 * @returns {number}
 */
export function listLength(content, key) {
  const value = resolveTextKey(content, key);
  if (!Array.isArray(value) || value.length === 0) {
    throw new ConfigError(`Missing text key: ${key} (expected a non-empty list)`);
  }
  return value.length;
}

/**
 * Escaped texts of a list of Content_Entries (for example the Material_Items), in configuration order.
 * @param {unknown} content
 * @param {string} key
 * @returns {string[]}
 */
export function tList(content, key) {
  const length = listLength(content, key);
  return Array.from({ length }, (_, i) => t(content, `${key}[${i}]`));
}
