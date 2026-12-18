import { describe, it, expect } from 'vitest';
import { buildFilterOptions } from '../../src/domain/filterOptions.js';
import { applyFilters } from '../../src/domain/applyFilters.js';

const dogs = [
  { name: 'Roïbos', sex: 'macho', size: 'grande', timeRange: '>5y' },
  { name: 'Luna', sex: 'hembra', size: 'pequeño', timeRange: '<1y' },
  { name: 'Toby', sex: 'macho', size: 'mediano', timeRange: '1-2y' },
  { name: 'Nala', sex: 'hembra', size: 'grande', timeRange: '3-5y' },
  { name: 'Coco', sex: 'macho', size: '', timeRange: '<1y' },
];

describe('buildFilterOptions', () => {
  it('returns distinct sex and size values in first-seen order, skipping blanks', () => {
    const options = buildFilterOptions(dogs);
    expect(options.sex).toEqual(['macho', 'hembra']);
    expect(options.size).toEqual(['grande', 'pequeño', 'mediano']);
  });

  it('always returns the four fixed time ranges with Spanish labels', () => {
    const expected = [
      { value: '<1y', label: 'Menos de 1 año' },
      { value: '1-2y', label: '1-2 años' },
      { value: '3-5y', label: '3-5 años' },
      { value: '>5y', label: 'Más de 5 años' },
    ];
    expect(buildFilterOptions(dogs).timeRange).toEqual(expected);
    expect(buildFilterOptions([])).toEqual({ sex: [], size: [], timeRange: expected });
  });
});

describe('applyFilters', () => {
  const names = (list) => list.map((dog) => dog.name);

  it('returns all dogs for an empty selection', () => {
    expect(names(applyFilters(dogs, {}))).toEqual(names(dogs));
    expect(names(applyFilters(dogs, { sex: '', size: [], timeRange: undefined }))).toEqual(names(dogs));
    expect(names(applyFilters(dogs, undefined))).toEqual(names(dogs));
  });

  it('returns a new array without mutating the input', () => {
    const result = applyFilters(dogs, {});
    expect(result).not.toBe(dogs);
    expect(dogs).toHaveLength(5);
  });

  it('keeps only dogs matching every selected criterion', () => {
    expect(names(applyFilters(dogs, { sex: 'macho' }))).toEqual(['Roïbos', 'Toby', 'Coco']);
    expect(names(applyFilters(dogs, { sex: 'hembra', size: 'grande' }))).toEqual(['Nala']);
    expect(names(applyFilters(dogs, { sex: 'macho', timeRange: '<1y' }))).toEqual(['Coco']);
    expect(names(applyFilters(dogs, { sex: 'hembra', timeRange: '>5y' }))).toEqual([]);
  });

  it('accepts several values for one criterion', () => {
    expect(names(applyFilters(dogs, { timeRange: ['<1y', '1-2y'] }))).toEqual(['Luna', 'Toby', 'Coco']);
  });
});
