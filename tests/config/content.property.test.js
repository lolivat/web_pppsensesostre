// Property tests for the Content_Config (task 7.5): page text key check and Draft_Status rules.
// Requirements 11.3, 26.2, 26.3, 26.4.
//
// The complete base tree is built here from PAGE_TEXT_KEYS and LIST_TEXT_KEYS, so the tests do not
// depend on the texts in config/content.json. The builder also records the key of every Content_Entry
// it creates, which gives an independent oracle for collectEntries, countDrafts and assertContentStatuses.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  assertContentStatuses,
  collectEntries,
  countDrafts,
  validateContentConfig,
  DRAFT_STATUSES,
} from '../../src/config/content.js';
import { PAGE_TEXT_KEYS, LIST_TEXT_KEYS, assertContentKeys } from '../../src/content/pageTextKeys.js';
import { ConfigError } from '../../src/errors.js';

const RUNS = { numRuns: 100 };

/** Every [page, key] pair required by PAGE_TEXT_KEYS. */
const PAGE_KEY_PAIRS = Object.entries(PAGE_TEXT_KEYS).flatMap(([page, keys]) => keys.map((key) => [page, key]));

const MISSING = Symbol('missing status');

function setPath(root, parts, value) {
  let current = root;
  for (const part of parts.slice(0, -1)) {
    if (current[part] === undefined) current[part] = {};
    current = current[part];
  }
  current[parts.at(-1)] = value;
}

/**
 * Builds a complete Content_Config.
 * @param {{ requirements: number, materialItems: number, steps: number, faq: Array<boolean> }} shape
 *   list lengths; each faq element says whether that FAQ entry has links.
 * @param {(index: number) => unknown} statusOf status for the n-th entry created (MISSING = no status).
 * @returns {{ tree: object, entries: Array<{ key: string, status: unknown }> }}
 */
function buildTree(shape, statusOf = () => 'borrador') {
  const entries = [];
  const entry = (key) => {
    const status = statusOf(entries.length);
    entries.push({ key, status: status === MISSING ? undefined : status });
    return status === MISSING ? { text: `Texto ${key}` } : { text: `Texto ${key}`, status };
  };
  const listOf = (key, n) => Array.from({ length: n }, (_, i) => entry(`${key}[${i}]`));
  const tree = {};
  for (const [, key] of PAGE_KEY_PAIRS) {
    let value;
    if (key === 'manada.teUnes.requirements') value = listOf(key, shape.requirements);
    else if (key === 'help.dona.material.items') value = listOf(key, shape.materialItems);
    else if (key === 'adoptionSteps') {
      value = Array.from({ length: shape.steps }, (_, i) => ({
        title: entry(`${key}[${i}].title`),
        description: entry(`${key}[${i}].description`),
      }));
    } else if (key === 'faq') {
      value = shape.faq.map((hasLinks, i) => {
        const item = { question: entry(`${key}[${i}].question`), answer: entry(`${key}[${i}].answer`) };
        if (hasLinks) item.links = [{ label: 'Enlace', url: 'https://example.org/' }];
        return item;
      });
    } else value = entry(key);
    setPath(tree, key.split('.'), value);
  }
  return { tree, entries };
}

const shapeArb = fc.record({
  requirements: fc.integer({ min: 1, max: 4 }),
  materialItems: fc.integer({ min: 1, max: 6 }),
  steps: fc.integer({ min: 1, max: 5 }),
  faq: fc.array(fc.boolean(), { minLength: 1, maxLength: 6 }),
});

/** Parses `Missing text key(s): a (p1), b (p2)` into a sorted list of "key (page)" items. */
function missingItems(message) {
  const prefix = 'Missing text key(s): ';
  expect(message.startsWith(prefix)).toBe(true);
  return message.slice(prefix.length).split(', ').sort();
}

function errorOf(fn) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('Content_Config properties', () => {
  // Feature: ppp-sense-sostre-website, Property 50: Missing text keys always fail the build naming every key and its page
  // **Validates: Requirements 26.4**
  it('Property 50: removing any non-empty subset of PAGE_TEXT_KEYS fails naming exactly the removed keys and pages', () => {
    const removalArb = fc
      .uniqueArray(fc.integer({ min: 0, max: PAGE_KEY_PAIRS.length - 1 }), {
        minLength: 1,
        maxLength: PAGE_KEY_PAIRS.length,
      })
      // How each key is removed: delete it, or (for list keys) leave an empty list,
      // or (for entry keys) replace the entry by a value that is not a Content_Entry.
      .chain((indexes) =>
        fc.tuple(fc.constant(indexes), fc.array(fc.constantFrom('delete', 'empty'), {
          minLength: indexes.length,
          maxLength: indexes.length,
        })),
      );

    fc.assert(
      fc.property(shapeArb, removalArb, (shape, [indexes, modes]) => {
        const { tree } = buildTree(shape);
        expect(() => assertContentKeys(tree)).not.toThrow();

        const removed = indexes.map((i) => PAGE_KEY_PAIRS[i]);
        removed.forEach(([, key], n) => {
          const parts = key.split('.');
          const parent = parts.slice(0, -1).reduce((node, part) => node[part], tree);
          const last = parts.at(-1);
          if (modes[n] === 'delete') delete parent[last];
          else parent[last] = LIST_TEXT_KEYS.includes(key) ? [] : { status: 'borrador' };
        });

        const error = errorOf(() => assertContentKeys(tree));
        expect(error).toBeInstanceOf(ConfigError);
        const expected = removed.map(([page, key]) => `${key} (${page})`).sort();
        expect(missingItems(error.message)).toEqual(expected);
      }),
      RUNS,
    );
  });

  it('Property 50: a complete Content_Config never fails the key check', () => {
    fc.assert(
      fc.property(shapeArb, (shape) => {
        const { tree } = buildTree(shape);
        expect(() => assertContentKeys(tree, PAGE_TEXT_KEYS, { listKeys: LIST_TEXT_KEYS })).not.toThrow();
      }),
      RUNS,
    );
  });

  // Feature: ppp-sense-sostre-website, Property 51: Draft count equals the number of "borrador" entries and invalid statuses fail
  // **Validates: Requirements 11.3, 26.2, 26.3**
  it('Property 51: with valid statuses, countDrafts equals the number of "borrador" entries and nothing fails', () => {
    fc.assert(
      fc.property(
        shapeArb,
        fc.array(fc.constantFrom(...DRAFT_STATUSES), { minLength: 200, maxLength: 200 }),
        (shape, statuses) => {
          const { tree, entries } = buildTree(shape, (i) => statuses[i]);
          const drafts = entries.filter((e) => e.status === 'borrador').length;

          expect(collectEntries(tree).map((e) => e.key).sort()).toEqual(entries.map((e) => e.key).sort());
          expect(countDrafts(tree)).toBe(drafts);
          expect(() => assertContentStatuses(tree)).not.toThrow();
          expect(validateContentConfig(tree)).toBe(tree);
        },
      ),
      RUNS,
    );
  });

  it('Property 51: any missing or unknown status fails naming the key of each such entry', () => {
    const invalidStatus = fc.oneof(
      fc.constant(MISSING),
      fc.constantFrom('', 'Borrador', 'REVISADO', 'draft', 'listo', ' borrador', null, 0, 1, true, false),
      fc.stringMatching(/^[a-z]{1,10}$/).filter((s) => !DRAFT_STATUSES.includes(s)),
    );
    const statusArb = fc.oneof(fc.constantFrom(...DRAFT_STATUSES), invalidStatus);

    fc.assert(
      fc.property(
        shapeArb,
        fc.array(statusArb, { minLength: 200, maxLength: 200 }),
        fc.nat(),
        invalidStatus,
        (shape, statuses, pick, forced) => {
          const total = buildTree(shape).entries.length;
          // Guarantee at least one invalid entry (possibly inside a list).
          const assigned = statuses.slice(0, total);
          assigned[pick % total] = forced;
          const { tree, entries } = buildTree(shape, (i) => assigned[i]);

          const invalid = entries.filter((e) => !DRAFT_STATUSES.includes(e.status));
          const valid = entries.filter((e) => DRAFT_STATUSES.includes(e.status));
          expect(invalid.length).toBeGreaterThan(0);

          const error = errorOf(() => assertContentStatuses(tree));
          expect(error).toBeInstanceOf(ConfigError);
          const names = (key) => error.message.includes(`: ${key} (`) || error.message.includes(`, ${key} (`);
          for (const { key } of invalid) expect(names(key)).toBe(true);
          for (const { key } of valid) expect(names(key)).toBe(false);

          expect(() => validateContentConfig(tree)).toThrow(ConfigError);
          // Drafts are still counted, never thrown.
          expect(countDrafts(tree)).toBe(entries.filter((e) => e.status === 'borrador').length);
        },
      ),
      RUNS,
    );
  });
});
