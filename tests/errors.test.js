import { describe, it, expect } from 'vitest';
import {
  ConfigError,
  ValidationError,
  FolderNotFoundError,
  SheetReadError,
  InvalidDogDataError,
} from '../src/errors.js';

describe('errors', () => {
  it('all error types are Error subclasses with their own name', () => {
    const cases = [
      [new ConfigError('x'), 'ConfigError'],
      [new ValidationError('x'), 'ValidationError'],
      [new FolderNotFoundError('202612'), 'FolderNotFoundError'],
      [new SheetReadError('x'), 'SheetReadError'],
      [new InvalidDogDataError('x'), 'InvalidDogDataError'],
    ];
    for (const [err, name] of cases) {
      expect(err).toBeInstanceOf(Error);
      expect(err.name).toBe(name);
    }
  });

  it('FolderNotFoundError names the period, also with a custom message', () => {
    expect(new FolderNotFoundError('202612').message).toContain('202612');
    const custom = new FolderNotFoundError('202501', 'Nothing here');
    expect(custom.message).toContain('202501');
    expect(custom.period).toBe('202501');
  });

  it('InvalidDogDataError carries the offending rows', () => {
    const rows = [{ rowNumber: 4, name: 'Luna', rawValue: '' }];
    const err = new InvalidDogDataError('bad rows', rows);
    expect(err.rows).toEqual(rows);
    expect(new InvalidDogDataError('no rows').rows).toEqual([]);
  });
});
