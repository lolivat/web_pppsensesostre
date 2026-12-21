import { describe, it, expect } from 'vitest';
import { parseDogRows } from '../../src/data/parseDogs.js';
import { normalizeName } from '../../src/matching/normalizeName.js';
import { InvalidDogDataError } from '../../src/errors.js';

const BUILD_DATE = new Date(Date.UTC(2026, 5, 1));
const HEADER = ['Nombre', 'Sexo', 'Tamaño', 'Raza', 'Año de llegada', 'Descripción'];

function catchError(fn) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected an error');
}

describe('normalizeName', () => {
  it('strips accents, trims, collapses whitespace and lowercases', () => {
    expect(normalizeName('  Roïbos ')).toBe('roibos');
    expect(normalizeName('AÑO   de\tLlegada')).toBe('ano de llegada');
    expect(normalizeName(undefined)).toBe('');
  });
});

describe('parseDogRows', () => {
  it('maps fields by header name regardless of order, case and accents', () => {
    const rows = [
      ['DESCRIPCION', 'extra', 'ano de llegada', 'raza', 'tamano', 'SEXO', ' nombre ', 'edad', 'instagram'],
      ['osito amoroso', 'x', '2021', 'Mestizo', 'grande', 'Hembra ', 'Roïbos', '8', 'https://www.instagram.com/p/abc/'],
    ];
    const { dogs, warnings } = parseDogRows(rows, BUILD_DATE);
    expect(warnings).toEqual([]);
    expect(dogs).toEqual([
      {
        id: 'roibos',
        name: 'Roïbos',
        sex: 'hembra',
        age: 8,
        size: 'grande',
        breed: 'Mestizo',
        arrivalYear: 2021,
        timeRange: '3-5y',
        description: 'osito amoroso',
        instagram: 'https://www.instagram.com/p/abc/',
      },
    ]);
  });

  it('accepts numeric cells and short rows', () => {
    const { dogs } = parseDogRows([HEADER, ['Toby', 'macho', 'mediano', 'Galgo', 2026]], BUILD_DATE);
    expect(dogs[0]).toMatchObject({ arrivalYear: 2026, timeRange: '<1y', description: '', age: null, instagram: null });
  });

  it('names every missing required header and no present one', () => {
    const error = catchError(() => parseDogRows([['Nombre', 'Tamaño', 'Descripción']], BUILD_DATE));
    expect(error).toBeInstanceOf(InvalidDogDataError);
    expect(error.message).toBe('Missing required column(s) in the Sheet: Sexo, Año de llegada');
  });

  it('skips rows without Nombre with a missing-name warning', () => {
    const rows = [HEADER, ['  ', 'macho', '', '', 'bad'], ['Luna', 'hembra', 'pequeño', '', '2020', 'dulce']];
    const { dogs, warnings } = parseDogRows(rows, BUILD_DATE);
    expect(dogs.map((d) => d.name)).toEqual(['Luna']);
    expect(warnings).toEqual([{ type: 'missing-name', rowNumber: 2 }]);
  });

  it('ignores invalid Edad with an invalid-age warning and keeps empty Edad silent', () => {
    const rows = [
      [...HEADER, 'Edad'],
      ['A', 'macho', '', '', '2020', '', '8 años'],
      ['B', 'macho', '', '', '2020', '', '-1'],
      ['C', 'macho', '', '', '2020', '', ''],
      ['D', 'macho', '', '', '2020', '', '0'],
    ];
    const { dogs, warnings } = parseDogRows(rows, BUILD_DATE);
    expect(dogs.map((d) => d.age)).toEqual([null, null, null, 0]);
    expect(warnings).toEqual([
      { type: 'invalid-age', rowNumber: 2, dogName: 'A', rawValue: '8 años' },
      { type: 'invalid-age', rowNumber: 3, dogName: 'B', rawValue: '-1' },
    ]);
  });

  it('lists every invalid Año de llegada and Sexo after evaluating all rows', () => {
    const rows = [
      HEADER,
      ['Luna', 'hembra', '', '', ''],
      ['Rex', 'macho', '', '', '2019'],
      ['Toby', 'macho', '', '', '2030'],
      ['Nube', 'hembrita', '', '', '2020'],
      ['Kira', 'hembra', '', '', '03/2021'],
    ];
    const error = catchError(() => parseDogRows(rows, BUILD_DATE));
    expect(error).toBeInstanceOf(InvalidDogDataError);
    expect(error.rows.map((r) => [r.rowNumber, r.name, r.rawValue])).toEqual([
      [2, 'Luna', ''],
      [4, 'Toby', '2030'],
      [6, 'Kira', '03/2021'],
      [5, 'Nube', 'hembrita'],
    ]);
    expect(error.message).toContain('row 4 (Toby): "2030"');
    expect(error.message).toContain('row 5 (Nube): "hembrita"');
    expect(error.message).not.toContain('row 3');
  });
});

describe('optional Raza column', () => {
  it('parses a Sheet without a Raza column and leaves breed empty', () => {
    const rows = [['Nombre', 'Sexo', 'Edad', 'Año de llegada', 'Tamaño', 'Descripción'], ['Pollito', 'Macho', '10', '2020', 'grande', 'osito']];
    const { dogs } = parseDogRows(rows, BUILD_DATE);
    expect(dogs).toHaveLength(1);
    expect(dogs[0].breed).toBe('');
  });
});
