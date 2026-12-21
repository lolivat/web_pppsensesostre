// Sheet row parser (Requirements 3.1 to 3.4, 3.6 to 3.13).
// Pure function: converts the raw rows of the Data_Sheet into Dog objects plus build warnings.

import { InvalidDogDataError } from '../errors.js';
import { normalizeName } from '../matching/normalizeName.js';
import { parseArrivalYear, MIN_ARRIVAL_YEAR } from '../domain/arrivalYear.js';
import { computeTimeRange } from '../domain/timeRange.js';

/** Required headers, in the order used in error messages. */
export const REQUIRED_HEADERS = Object.freeze(['Nombre', 'Sexo', 'Tamaño', 'Año de llegada', 'Descripción']);
/** Optional headers (Raza became optional on 2026-12-21: the owner's Sheet has no breed column). */
export const OPTIONAL_HEADERS = Object.freeze(['Raza', 'Edad', 'Instagram']);

const FIELD_BY_HEADER = Object.freeze({
  Nombre: 'name',
  Sexo: 'sex',
  'Tamaño': 'size',
  Raza: 'breed',
  'Año de llegada': 'arrivalYear',
  'Descripción': 'description',
  Edad: 'age',
  Instagram: 'instagram',
});

const VALID_SEXES = new Set(['macho', 'hembra']);
const NON_NEGATIVE_INTEGER = /^[0-9]+$/;

// Sheet cells may arrive as numbers or be absent (the API trims trailing empty cells).
function cellText(row, index) {
  if (index === undefined || !Array.isArray(row)) return '';
  const value = row[index];
  if (value === null || value === undefined) return '';
  return String(value);
}

// Maps each known header to its column index; the first matching column wins, extra columns are ignored.
function locateColumns(headerRow) {
  const wanted = new Map([...REQUIRED_HEADERS, ...OPTIONAL_HEADERS].map((h) => [normalizeName(h), h]));
  const columns = {};
  (Array.isArray(headerRow) ? headerRow : []).forEach((cell, index) => {
    const header = wanted.get(normalizeName(cell));
    if (header !== undefined && columns[FIELD_BY_HEADER[header]] === undefined) {
      columns[FIELD_BY_HEADER[header]] = index;
    }
  });
  const missing = REQUIRED_HEADERS.filter((h) => columns[FIELD_BY_HEADER[h]] === undefined);
  if (missing.length > 0) {
    throw new InvalidDogDataError(`Missing required column(s) in the Sheet: ${missing.join(', ')}`);
  }
  return columns;
}

function formatOffenders(list) {
  return list.map((o) => `  - row ${o.rowNumber} (${o.name}): ${JSON.stringify(o.rawValue)}`).join('\n');
}

function buildErrorMessage(yearOffenders, sexOffenders, buildYear) {
  const parts = [];
  if (yearOffenders.length > 0) {
    parts.push(
      `Año de llegada is mandatory (4-digit year from ${MIN_ARRIVAL_YEAR} to ${buildYear}). ` +
        `${yearOffenders.length} row(s) are missing or invalid:\n${formatOffenders(yearOffenders)}`,
    );
  }
  if (sexOffenders.length > 0) {
    parts.push(
      `Sexo must be macho or hembra. ${sexOffenders.length} row(s) are invalid:\n${formatOffenders(sexOffenders)}`,
    );
  }
  return parts.join('\n');
}

/**
 * Parses the Data_Sheet rows. The first row is the header; columns are located by header name
 * (case, accent and whitespace insensitive), never by position.
 *
 * Returned dogs have: id (normalized name), name, sex ('macho'|'hembra'), age (number|null), size, breed,
 * arrivalYear, timeRange, description and instagram (raw trimmed cell or null; validated later with
 * parseInstagramPostUrl). Row numbers are 1-based Sheet rows (the header is row 1).
 *
 * @param {unknown[][]} rows Raw Sheet values.
 * @param {Date} buildDate Build date; Build_Year is its UTC year.
 * @returns {{ dogs: object[], warnings: object[] }}
 * @throws {InvalidDogDataError} Missing required headers (before any row is read), or after evaluating
 *   every row when a named row has a missing/invalid Año de llegada or Sexo. `.rows` lists every offender.
 */
export function parseDogRows(rows, buildDate) {
  const buildYear = buildDate.getUTCFullYear();
  const allRows = Array.isArray(rows) ? rows : [];
  const columns = locateColumns(allRows[0]);

  const dogs = [];
  const warnings = [];
  const yearOffenders = [];
  const sexOffenders = [];

  for (let i = 1; i < allRows.length; i += 1) {
    const row = allRows[i];
    const rowNumber = i + 1;
    const name = cellText(row, columns.name).trim();
    if (name === '') {
      warnings.push({ type: 'missing-name', rowNumber });
      continue;
    }

    const rawYear = cellText(row, columns.arrivalYear);
    const year = parseArrivalYear(rawYear, buildYear);
    if (!year.valid) yearOffenders.push({ rowNumber, name, rawValue: rawYear, field: 'Año de llegada' });

    const rawSex = cellText(row, columns.sex);
    const sex = normalizeName(rawSex);
    if (!VALID_SEXES.has(sex)) sexOffenders.push({ rowNumber, name, rawValue: rawSex, field: 'Sexo' });

    let age = null;
    if (columns.age !== undefined) {
      const rawAge = cellText(row, columns.age);
      const trimmedAge = rawAge.trim();
      if (NON_NEGATIVE_INTEGER.test(trimmedAge)) {
        age = Number(trimmedAge);
      } else if (trimmedAge !== '') {
        warnings.push({ type: 'invalid-age', rowNumber, dogName: name, rawValue: rawAge });
      }
    }

    const instagramRaw = columns.instagram === undefined ? '' : cellText(row, columns.instagram).trim();

    if (!year.valid || !VALID_SEXES.has(sex)) continue;

    dogs.push({
      id: normalizeName(name),
      name,
      sex,
      age,
      size: cellText(row, columns.size).trim(),
      breed: cellText(row, columns.breed).trim(),
      arrivalYear: year.year,
      timeRange: computeTimeRange(buildYear, year.year),
      description: cellText(row, columns.description).trim(),
      instagram: instagramRaw === '' ? null : instagramRaw,
    });
  }

  if (yearOffenders.length > 0 || sexOffenders.length > 0) {
    throw new InvalidDogDataError(buildErrorMessage(yearOffenders, sexOffenders, buildYear), [
      ...yearOffenders,
      ...sexOffenders,
    ]);
  }

  return { dogs, warnings };
}
