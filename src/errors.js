// Error types thrown by the Site_Generator.
// All extend Error so the CLI top-level handler can print a clean message and exit non-zero.

/** Missing secrets, invalid URLs, IBAN or content configuration problems. */
export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

/** Invalid input values, e.g. a Period that does not match YYYYMM. */
export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** No Dog_Folder of the requested Period exists in the Pictures_Folder. */
export class FolderNotFoundError extends Error {
  /**
   * @param {string} period Requested Period (YYYYMM), always named in the message.
   * @param {string} [message] Optional custom message; the Period is appended if missing.
   */
  constructor(period, message) {
    const base = message ?? `No folder found for period ${period} in the pictures folder (expected folders named ${period}_<name>).`;
    super(base.includes(String(period)) ? base : `${base} (period ${period})`);
    this.name = 'FolderNotFoundError';
    this.period = period;
  }
}

/** The Data_Sheet could not be read. The message must never include credential values. */
export class SheetReadError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'SheetReadError';
  }
}

/**
 * Invalid dog data in the Data_Sheet (missing required headers, invalid Año de llegada or Sexo).
 * Carries the list of offending rows: [{ rowNumber, name, rawValue, field? }].
 */
export class InvalidDogDataError extends Error {
  /**
   * @param {string} message
   * @param {Array<{ rowNumber: number, name: string, rawValue: string, field?: string }>} [rows]
   */
  constructor(message, rows = []) {
    super(message);
    this.name = 'InvalidDogDataError';
    this.rows = rows;
  }
}
