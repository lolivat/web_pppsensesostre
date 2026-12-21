// Feature: ppp-sense-sostre-website, Property 6: Sheet row parsing preserves valid rows and maps fields correctly
// Feature: ppp-sense-sostre-website, Property 7: Missing or invalid arrival years or Sexo values always fail the build and list every offending row
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseDogRows, REQUIRED_HEADERS, OPTIONAL_HEADERS } from '../../src/data/parseDogs.js';
import { normalizeName } from '../../src/matching/normalizeName.js';
import { InvalidDogDataError } from '../../src/errors.js';

const RUNS = { numRuns: 150 };
const FIELD = {
  Nombre: 'name',
  Sexo: 'sex',
  'Tamaño': 'size',
  Raza: 'breed',
  'Año de llegada': 'arrivalYear',
  'Descripción': 'description',
  Edad: 'age',
  Instagram: 'instagram',
};
const KNOWN_KEYS = new Set([...REQUIRED_HEADERS, ...OPTIONAL_HEADERS].map((h) => normalizeName(h)));

function catchError(fn) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

// ---------- generators ----------

const pad = fc.constantFrom('', ' ', '  ', '\t');

/** Case, accent and whitespace variant of a word or header (same normalizeName key). */
function variantOf(text) {
  const base = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return fc
    .tuple(
      fc.array(fc.tuple(fc.boolean(), fc.constantFrom('', '', '\u0301', '\u0308')), {
        minLength: base.length,
        maxLength: base.length,
      }),
      fc.boolean(),
      pad,
      pad,
    )
    .map(([chars, keepOriginal, left, right]) => {
      const core = keepOriginal
        ? text
        : [...base]
            .map((ch, i) => {
              const [upper, mark] = chars[i];
              const c = upper ? ch.toUpperCase() : ch.toLowerCase();
              return /[a-z]/i.test(ch) ? (c + mark).normalize('NFC') : c;
            })
            .join('');
      return `${left}${core}${right}`;
    });
}

const extraHeader = fc
  .string({ maxLength: 12 })
  .filter((s) => !KNOWN_KEYS.has(normalizeName(s)));

const buildYearArb = fc.integer({ min: 1995, max: 2060 });
const buildDateOf = (year) => fc
  .tuple(fc.integer({ min: 0, max: 11 }), fc.integer({ min: 1, max: 28 }))
  .map(([m, d]) => new Date(Date.UTC(year, m, d, 12)));

const nonBlank = fc.string({ minLength: 1, maxLength: 15 }).filter((s) => s.trim() !== '');
const blank = fc.constantFrom('', ' ', '   ', '\t');
const cellString = fc.string({ maxLength: 20 });

const validYear = (buildYear) => fc
  .tuple(fc.integer({ min: 1990, max: buildYear }), pad, pad)
  .map(([y, l, r]) => `${l}${y}${r}`);

const invalidYear = (buildYear) => fc.oneof(
  fc.constantFrom('', '   ', '03/2021', '21', '1989', '2021.0', 'abcd', String(buildYear + 1)),
  fc.integer({ min: buildYear + 1, max: 9999 }).map(String),
  fc.integer({ min: 0, max: 1989 }).map((y) => String(y).padStart(4, '0')),
  fc.string({ maxLength: 8 }).filter((s) => !/^[0-9]{4}$/.test(s.trim())),
);

const validSex = fc.constantFrom('macho', 'hembra').chain(variantOf);
const invalidSex = fc.oneof(
  fc.constantFrom('', ' ', 'M', 'H', 'macho hembra', 'male'),
  fc.string({ maxLength: 8 }),
).filter((s) => !['macho', 'hembra'].includes(normalizeName(s)));

const validAge = fc.integer({ min: 0, max: 30 }).map(String);
const invalidAge = fc.oneof(
  fc.constantFrom('3.5', '-1', 'dos', '1 año'),
  fc.string({ minLength: 1, maxLength: 6 }),
).filter((s) => s.trim() !== '' && !/^[0-9]+$/.test(s.trim()));
const ageCell = fc.oneof(validAge, invalidAge, blank);

/** Header layout: shuffled required headers (as variants), optional headers and extra columns. */
const layoutArb = fc
  .record({
    withBreed: fc.boolean(),
    withAge: fc.boolean(),
    withInstagram: fc.boolean(),
    extras: fc.array(extraHeader, { maxLength: 3 }),
  })
  .chain(({ withBreed, withAge, withInstagram, extras }) => {
    const canon = [...REQUIRED_HEADERS];
    if (withBreed) canon.push('Raza');
    if (withAge) canon.push('Edad');
    if (withInstagram) canon.push('Instagram');
    const cols = [...canon.map((h) => ({ canon: h })), ...extras.map((e) => ({ extra: e }))];
    return fc.tuple(
      fc.shuffledSubarray(cols, { minLength: cols.length, maxLength: cols.length }),
      fc.tuple(...canon.map((h) => variantOf(h))),
    ).map(([shuffled, variants]) => {
      const variantByCanon = Object.fromEntries(canon.map((h, i) => [h, variants[i]]));
      return {
        columns: shuffled,
        header: shuffled.map((c) => (c.canon ? variantByCanon[c.canon] : c.extra)),
        withBreed,
        withAge,
        withInstagram,
      };
    });
  });

/** Turns per-field records into Sheet rows following the layout; trailing empty cells are dropped. */
function toSheet(layout, records) {
  const rows = records.map((rec) => {
    const row = layout.columns.map((c) => (c.canon ? rec[FIELD[c.canon]] : rec.extraValue));
    while (row.length > 0 && row[row.length - 1] === '') row.pop();
    return row;
  });
  return [layout.header, ...rows];
}

const validRecord = (buildYear) => fc.record({
  name: nonBlank,
  sex: validSex,
  size: cellString,
  breed: cellString,
  arrivalYear: validYear(buildYear),
  description: cellString,
  age: ageCell,
  instagram: fc.oneof(blank, cellString),
  extraValue: cellString,
});

// ---------- Property 6 ----------

describe('Feature: ppp-sense-sostre-website, Property 6: Sheet row parsing preserves valid rows and maps fields correctly', () => {
  // **Validates: Requirements 3.1, 3.2, 3.3, 3.6, 3.7, 3.10, 3.11, 3.13**
  it('produces one correctly mapped dog per named valid row and a missing-name warning per blank-name row', () => {
    fc.assert(
      fc.property(
        buildYearArb.chain((y) => fc.tuple(
          buildDateOf(y),
          layoutArb,
          fc.array(
            fc.oneof(
              { weight: 4, arbitrary: validRecord(y).map((r) => ({ ...r, blankName: false })) },
              { weight: 1, arbitrary: fc.tuple(validRecord(y), blank).map(([r, b]) => ({ ...r, name: b, blankName: true })) },
            ),
            { maxLength: 8 },
          ),
        )),
        ([buildDate, layout, records]) => {
          const { dogs, warnings } = parseDogRows(toSheet(layout, records), buildDate);

          const named = records.map((r, i) => ({ r, rowNumber: i + 2 })).filter(({ r }) => !r.blankName);
          expect(dogs).toHaveLength(named.length);

          named.forEach(({ r, rowNumber }, k) => {
            const dog = dogs[k];
            expect(dog.name).toBe(r.name.trim());
            expect(dog.id).toBe(normalizeName(r.name));
            expect(dog.sex).toBe(normalizeName(r.sex));
            expect(dog.size).toBe(r.size.trim());
            expect(dog.breed).toBe(layout.withBreed ? r.breed.trim() : '');
            expect(dog.arrivalYear).toBe(Number(r.arrivalYear.trim()));
            expect(dog.description).toBe(r.description.trim());
            const ig = layout.withInstagram ? r.instagram.trim() : '';
            expect(dog.instagram).toBe(ig === '' ? null : ig);

            const ageText = layout.withAge ? r.age.trim() : '';
            const ageWarning = warnings.find((w) => w.type === 'invalid-age' && w.rowNumber === rowNumber);
            if (/^[0-9]+$/.test(ageText)) {
              expect(dog.age).toBe(Number(ageText));
              expect(ageWarning).toBeUndefined();
            } else {
              expect(dog.age).toBeNull();
              if (ageText === '') expect(ageWarning).toBeUndefined();
              else expect(ageWarning).toMatchObject({ rowNumber, dogName: r.name.trim() });
            }
          });

          const blankRows = records.map((r, i) => (r.blankName ? i + 2 : null)).filter((n) => n !== null);
          const missingName = warnings.filter((w) => w.type === 'missing-name').map((w) => w.rowNumber);
          expect(missingName).toEqual(blankRows);
        },
      ),
      RUNS,
    );
  });

  it('names every missing required header and no present header', () => {
    fc.assert(
      fc.property(
        layoutArb,
        fc.subarray([...REQUIRED_HEADERS], { minLength: 1 }),
        buildDateOf(2026),
        (layout, missing, buildDate) => {
          const keep = layout.columns.map((c, i) => i).filter((i) => !missing.includes(layout.columns[i].canon));
          const header = keep.map((i) => layout.header[i]);
          const error = catchError(() => parseDogRows([header, header.map(() => 'x')], buildDate));
          expect(error).toBeInstanceOf(InvalidDogDataError);
          const listed = error.message.split(': ').slice(1).join(': ').split(', ');
          expect(listed).toEqual(REQUIRED_HEADERS.filter((h) => missing.includes(h)));
        },
      ),
      RUNS,
    );
  });

  it('accepts specific accent and case header variants', () => {
    const date = new Date(Date.UTC(2026, 5, 1));
    for (const yearHeader of ['AÑO DE LLEGADA', 'ano de llegada', 'Año de llegada']) {
      const rows = [
        ['raza', 'DESCRIPCION', yearHeader, 'Tamano', 'sexo', 'NOMBRE', 'Notas'],
        ['Mestizo', 'Bueno', '2021', 'Grande', 'HEMBRA', 'Roïbos', 'n/a'],
      ];
      const { dogs } = parseDogRows(rows, date);
      expect(dogs).toEqual([
        expect.objectContaining({ name: 'Roïbos', sex: 'hembra', breed: 'Mestizo', size: 'Grande', arrivalYear: 2021 }),
      ]);
    }
  });

  it('fails the demo sheet naming Sexo and Año de llegada (Raza is optional)', () => {
    const error = catchError(() =>
      parseDogRows([['Nombre', 'Edad', 'Tamaño', 'Descripción'], ['Luna', '3', 'Mediano', 'Dulce']], new Date(Date.UTC(2026, 0, 1))),
    );
    expect(error).toBeInstanceOf(InvalidDogDataError);
    expect(error.message).toMatch(/Sexo/);
    expect(error.message).not.toMatch(/Raza/);
    expect(error.message).toMatch(/Año de llegada/);
    expect(error.message).not.toMatch(/Nombre|Tamaño|Descripción/);
  });

  it('fails a sheet with the old "Fecha de llegada" header naming only Año de llegada', () => {
    const error = catchError(() =>
      parseDogRows(
        [['Nombre', 'Sexo', 'Tamaño', 'Raza', 'Fecha de llegada', 'Descripción'], ['Luna', 'hembra', 'M', 'Mestizo', '2021', 'x']],
        new Date(Date.UTC(2026, 0, 1)),
      ),
    );
    expect(error).toBeInstanceOf(InvalidDogDataError);
    expect(error.message.split(': ').pop()).toBe('Año de llegada');
  });
});

// ---------- Property 7 ----------

describe('Feature: ppp-sense-sostre-website, Property 7: Missing or invalid arrival years or Sexo values always fail the build and list every offending row', () => {
  // **Validates: Requirements 3.4, 3.8, 3.9, 3.12**
  const mixedRecord = (buildYear) => fc.record({
    base: validRecord(buildYear),
    badYear: fc.option(invalidYear(buildYear), { freq: 3 }),
    badSex: fc.option(invalidSex, { freq: 3 }),
  }).map(({ base, badYear, badSex }) => ({
    ...base,
    arrivalYear: badYear ?? base.arrivalYear,
    sex: badSex ?? base.sex,
    yearInvalid: badYear !== null,
    sexInvalid: badSex !== null,
  }));

  it('throws listing every offending named row, or succeeds with valid year, timeRange and sex', () => {
    fc.assert(
      fc.property(
        buildYearArb.chain((y) => fc.tuple(
          fc.constant(y),
          buildDateOf(y),
          layoutArb,
          fc.array(
            fc.oneof(
              { weight: 5, arbitrary: mixedRecord(y) },
              // Blank-name rows never count as offenders, even with invalid values.
              { weight: 1, arbitrary: fc.tuple(mixedRecord(y), blank).map(([r, b]) => ({ ...r, name: b, blank: true })) },
            ),
            { minLength: 1, maxLength: 8 },
          ),
        )),
        ([buildYear, buildDate, layout, records]) => {
          const sheet = toSheet(layout, records);
          const indexed = records.map((r, i) => ({ r, rowNumber: i + 2 })).filter(({ r }) => !r.blank);
          const yearOff = indexed.filter(({ r }) => r.yearInvalid);
          const sexOff = indexed.filter(({ r }) => r.sexInvalid);
          const error = catchError(() => parseDogRows(sheet, buildDate));

          if (yearOff.length === 0 && sexOff.length === 0) {
            expect(error).toBeUndefined();
            const { dogs } = parseDogRows(sheet, buildDate);
            expect(dogs).toHaveLength(indexed.length);
            for (const dog of dogs) {
              expect(Number.isInteger(dog.arrivalYear)).toBe(true);
              expect(dog.arrivalYear).toBeGreaterThanOrEqual(1990);
              expect(dog.arrivalYear).toBeLessThanOrEqual(buildYear);
              expect(dog.timeRange).toBeDefined();
              expect(['macho', 'hembra']).toContain(dog.sex);
            }
            return;
          }

          expect(error).toBeInstanceOf(InvalidDogDataError);
          const expectedRows = [
            ...yearOff.map(({ r, rowNumber }) => ({ rowNumber, name: r.name.trim(), rawValue: r.arrivalYear, field: 'Año de llegada' })),
            ...sexOff.map(({ r, rowNumber }) => ({ rowNumber, name: r.name.trim(), rawValue: r.sex, field: 'Sexo' })),
          ];
          expect(error.rows).toEqual(expectedRows);
          for (const o of expectedRows) {
            expect(error.message).toContain(`row ${o.rowNumber} (${o.name}): ${JSON.stringify(o.rawValue)}`);
          }
          const offending = new Set(expectedRows.map((o) => o.rowNumber));
          for (const { rowNumber } of indexed.filter(({ rowNumber: n }) => !offending.has(n))) {
            expect(error.message).not.toContain(`row ${rowNumber} (`);
          }
        },
      ),
      RUNS,
    );
  });

  it('rejects the documented invalid years with Build_Year 2026 and lists every row', () => {
    const bad = ['', '2030', '1989', '03/2021', '21'];
    const rows = [
      ['Nombre', 'Sexo', 'Tamaño', 'Raza', 'Año de llegada', 'Descripción'],
      ...bad.map((y, i) => [`Perro${i}`, 'macho', 'M', 'Mestizo', y, 'x']),
      ['Bueno', 'hembra', 'M', 'Mestizo', '2026', 'x'],
      ['Raro', 'gato', 'M', 'Mestizo', '2020', 'x'],
    ];
    const error = catchError(() => parseDogRows(rows, new Date(Date.UTC(2026, 3, 1))));
    expect(error).toBeInstanceOf(InvalidDogDataError);
    expect(error.rows.map((o) => [o.rowNumber, o.field])).toEqual([
      [2, 'Año de llegada'], [3, 'Año de llegada'], [4, 'Año de llegada'], [5, 'Año de llegada'], [6, 'Año de llegada'],
      [8, 'Sexo'],
    ]);
    expect(error.message).not.toContain('row 7 (');
  });
});
