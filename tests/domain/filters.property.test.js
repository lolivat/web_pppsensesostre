// Property tests for the Filter_Panel options builder and the client-side catalog filter.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildFilterOptions } from '../../src/domain/filterOptions.js';
import { applyFilters } from '../../src/domain/applyFilters.js';

const RUNS = { numRuns: 200 };

const TIME_RANGES = ['<1y', '1-2y', '3-5y', '>5y'];

const isBlank = (value) => typeof value !== 'string' || value.trim() === '';

// Small pools make duplicates and matches likely; random strings and blanks cover the rest.
const sexArb = fc.oneof(
  fc.constantFrom('Macho', 'Hembra', 'macho', ''),
  fc.string({ maxLength: 8 }),
  fc.constantFrom(' ', '\t', undefined),
);
const sizeArb = fc.oneof(
  fc.constantFrom('Pequeño', 'Mediano', 'Grande', ''),
  fc.string({ maxLength: 8 }),
  fc.constantFrom(' ', '\n', undefined),
);

const dogArb = fc.record({
  name: fc.string({ maxLength: 10 }),
  sex: sexArb,
  size: sizeArb,
  timeRange: fc.constantFrom(...TIME_RANGES),
});

const dogsArb = fc.array(dogArb, { maxLength: 25 });

/** Reference: distinct non-blank values in first-seen order. */
function expectedDistinct(dogs, key) {
  const out = [];
  for (const dog of dogs) {
    const value = dog[key];
    if (!isBlank(value) && !out.includes(value)) out.push(value);
  }
  return out;
}

/** Selection value for one criterion: unselected forms, a single value, or a list of values. */
function criterionArb(valueArb) {
  return fc.oneof(
    fc.constantFrom(undefined, null, '', []),
    valueArb,
    fc.array(fc.oneof(valueArb, fc.constant('')), { maxLength: 3 }),
  );
}

const selectedSexArb = fc.oneof(fc.constantFrom('Macho', 'Hembra', 'macho'), fc.string({ maxLength: 8 }));
const selectedSizeArb = fc.oneof(fc.constantFrom('Pequeño', 'Mediano', 'Grande'), fc.string({ maxLength: 8 }));

const selectionArb = fc.record(
  {
    sex: criterionArb(selectedSexArb),
    size: criterionArb(selectedSizeArb),
    timeRange: criterionArb(fc.constantFrom(...TIME_RANGES)),
  },
  { requiredKeys: [] },
);

/** Reference: the accepted values for one criterion; empty means "not selected". */
function accepted(value) {
  if (value === undefined || value === null) return [];
  return (Array.isArray(value) ? value : [value]).filter((v) => v !== '');
}

function matches(dog, selection) {
  return ['sex', 'size', 'timeRange'].every((key) => {
    const values = accepted(selection[key]);
    return values.length === 0 || values.includes(dog[key]);
  });
}

describe('Feature: ppp-sense-sostre-website, Property 16: Filter options are exactly the distinct values present in the data', () => {
  // **Validates: Requirements 6.2**

  it('sex and size options equal the distinct non-blank values, with no extra or missing values', () => {
    fc.assert(
      fc.property(dogsArb, (dogs) => {
        const options = buildFilterOptions(dogs);
        for (const key of ['sex', 'size']) {
          expect(options[key]).toEqual(expectedDistinct(dogs, key));
          expect(new Set(options[key]).size).toBe(options[key].length);
          for (const value of options[key]) {
            expect(dogs.some((dog) => dog[key] === value)).toBe(true);
          }
        }
      }),
      RUNS,
    );
  });

  it('time range options are always the four fixed ranges, whatever the data', () => {
    fc.assert(
      fc.property(dogsArb, (dogs) => {
        const { timeRange } = buildFilterOptions(dogs);
        expect(timeRange.map((option) => option.value)).toEqual(TIME_RANGES);
        for (const option of timeRange) {
          expect(typeof option.label).toBe('string');
          expect(option.label.trim()).not.toBe('');
        }
      }),
      RUNS,
    );
  });
});

describe('Feature: ppp-sense-sostre-website, Property 18: Filtering returns exactly the dogs matching every selected criterion', () => {
  // **Validates: Requirements 6.5, 6.6**

  it('returns every matching dog and no failing dog, in original order, without mutating input', () => {
    fc.assert(
      fc.property(dogsArb, selectionArb, (dogs, selection) => {
        const snapshot = dogs.slice();
        const result = applyFilters(dogs, selection);
        expect(dogs).toEqual(snapshot);
        expect(result).not.toBe(dogs);
        // Dogs are distinct object references, so identity comparison checks exact membership and order.
        expect(result).toEqual(dogs.filter((dog) => matches(dog, selection)));
        for (const dog of dogs) {
          expect(result.includes(dog)).toBe(matches(dog, selection));
        }
      }),
      RUNS,
    );
  });

  it('returns the full list when nothing is selected', () => {
    const emptyValueArb = fc.constantFrom(undefined, null, '', []);
    const emptySelectionArb = fc.oneof(
      fc.constantFrom(undefined, null, {}),
      fc.record({ sex: emptyValueArb, size: emptyValueArb, timeRange: emptyValueArb }),
    );
    fc.assert(
      fc.property(dogsArb, emptySelectionArb, (dogs, selection) => {
        expect(applyFilters(dogs, selection)).toEqual(dogs);
      }),
      RUNS,
    );
  });
});
