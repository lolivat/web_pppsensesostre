import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadSecrets, REQUIRED_SECRETS } from '../../src/config/loadConfig.js';
import { redact, REDACTED } from '../../src/report/redact.js';
import { ConfigError } from '../../src/errors.js';

const RUNS = { numRuns: 200 };

// Non-blank secret value, prefixed so it cannot be confused with a secret name.
const presentValue = fc.string({ minLength: 1, maxLength: 40 }).map((s) => `v-${s}`);
// Ways a secret can be missing: key absent, blank, whitespace only, or not a string.
const missingValue = fc.constantFrom('__absent__', '', '   ', '\t\n', undefined, null, 42);

describe('Feature: ppp-sense-sostre-website, Property 4: Missing-secret detection names exactly the missing secrets', () => {
  // **Validates: Requirements 2.3**
  it('throws naming every missing secret and no present secret', () => {
    fc.assert(
      fc.property(
        fc.subarray([...REQUIRED_SECRETS]),
        fc.array(fc.tuple(presentValue, missingValue), {
          minLength: REQUIRED_SECRETS.length,
          maxLength: REQUIRED_SECRETS.length,
        }),
        (presentKeys, values) => {
          const env = {};
          REQUIRED_SECRETS.forEach((key, i) => {
            const [good, bad] = values[i];
            if (presentKeys.includes(key)) env[key] = good;
            else if (bad !== '__absent__') env[key] = bad;
          });
          const missingKeys = REQUIRED_SECRETS.filter((k) => !presentKeys.includes(k));

          if (missingKeys.length === 0) {
            const result = loadSecrets(env);
            for (const key of REQUIRED_SECRETS) expect(result[key]).toBe(env[key]);
            return;
          }

          let error;
          try {
            loadSecrets(env);
          } catch (e) {
            error = e;
          }
          expect(error).toBeInstanceOf(ConfigError);
          const named = error.message
            .slice(error.message.indexOf(':') + 1)
            .split(',')
            .map((s) => s.trim());
          expect(new Set(named)).toEqual(new Set(missingKeys));
          for (const key of presentKeys) {
            expect(error.message).not.toContain(key);
            expect(error.message).not.toContain(env[key]);
          }
        },
      ),
      RUNS,
    );
  });
});

describe('Feature: ppp-sense-sostre-website, Property 5: Log redaction never leaks secret values', () => {
  // **Validates: Requirements 2.4**
  // Include tricky secrets: fragments of the REDACTED marker and regex metacharacters.
  const markerFragment = fc
    .tuple(fc.nat(REDACTED.length - 1), fc.integer({ min: 1, max: REDACTED.length }))
    .map(([start, len]) => REDACTED.slice(start, start + len))
    .filter((s) => s.length > 0);
  const secretValue = fc.oneof(
    { weight: 6, arbitrary: fc.string({ minLength: 1, maxLength: 30 }) },
    { weight: 2, arbitrary: fc.string({ unit: fc.constantFrom(...'.*+?^${}()|[]\\'), minLength: 1, maxLength: 10 }) },
    { weight: 1, arbitrary: markerFragment },
  );

  it('output never contains any raw secret value present in the line', () => {
    fc.assert(
      fc.property(
        fc.array(secretValue, { minLength: 1, maxLength: 4 }),
        fc.array(fc.string({ maxLength: 20 }), { minLength: 1, maxLength: 6 }),
        (secrets, fillers) => {
          // Interleave filler text with every secret so each one appears in the line.
          const parts = [];
          fillers.forEach((f, i) => parts.push(f, secrets[i % secrets.length]));
          secrets.forEach((s) => parts.push(s));
          const line = parts.join('');

          const out = redact(line, secrets);
          for (const s of secrets) expect(out).not.toContain(s);

          const outFromObject = redact(line, Object.fromEntries(secrets.map((s, i) => [`K${i}`, s])));
          for (const s of secrets) expect(outFromObject).not.toContain(s);
        },
      ),
      RUNS,
    );
  });

  it('hides the private key of a JSON service account key, raw and JSON-escaped', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 30 }), fc.string({ maxLength: 20 }), (privateKey, filler) => {
        const accountKey = JSON.stringify({ type: 'service_account', private_key: privateKey });
        const escaped = JSON.stringify(privateKey).slice(1, -1);
        const line = `${filler}${privateKey}${filler}${escaped}${filler}`;
        const out = redact(line, { GOOGLE_SERVICE_ACCOUNT_KEY: accountKey });
        expect(out).not.toContain(privateKey);
        expect(out).not.toContain(escaped);
      }),
      RUNS,
    );
  });
});
