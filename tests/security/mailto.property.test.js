// Feature: ppp-sense-sostre-website, Property 25: Mailto links are fully percent-encoded
// **Validates: Requirements 13.7, 14.27, 16.1, 16.2, 16.6, 16.8, 20.3**
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  buildMailto,
  buildMoreInfoLink,
  buildFosterContactLink,
  buildAdoptionContactLink,
  FOSTER_SUBJECT,
  MORE_INFO_SUBJECT_PREFIX,
} from '../../src/domain/contactLinks.js';

const RUNS = { numRuns: 200 };

// Hostile fragments mixed with arbitrary well-formed Unicode (no lone surrogates).
const hostilePiece = fc.oneof(
  fc.constantFrom('&', '?', '#', '%', ',', ' ', '\r', '\n', '\r\n', '\t', '=', 'bcc=x@y.z', 'ñ', 'à', '🐶', '\u00a0', '%0A', '@'),
  fc.string({ unit: 'grapheme', maxLength: 6 }),
);
const hostileString = (minLength = 0) =>
  fc.array(hostilePiece, { minLength, maxLength: 8 }).map((parts) => parts.join(''));
const hostileAddress = hostileString(1).filter((s) => s.length > 0);
const addressList = (minLength, maxLength) => fc.array(hostileAddress, { minLength, maxLength });

/** Parses a mailto link by splitting on raw separators only, then decoding each value. */
function parseMailto(link) {
  expect(link.startsWith('mailto:')).toBe(true);
  const body = link.slice('mailto:'.length);
  const q = body.indexOf('?');
  const toPart = body.slice(0, q);
  const query = body.slice(q + 1);
  const params = query.split('&').map((pair) => {
    const eq = pair.indexOf('=');
    return { key: pair.slice(0, eq), value: pair.slice(eq + 1) };
  });
  const decodeList = (raw) => raw.split(',').map((a) => decodeURIComponent(a));
  return { toPart, query, params, decodeList };
}

function assertStructurallySafe(link) {
  expect(link.split('?').length - 1).toBe(1);
  expect(link.split('&').length - 1).toBeLessThanOrEqual(1);
  expect(link).not.toMatch(/[\s#]/u);
  expect(link).not.toMatch(/[\r\n]/);
  // Only ASCII remains after percent-encoding.
  expect(link).toMatch(/^[\x21-\x7e]+$/);
}

function assertOnlySubject(link, contactEmail, expectedSubject) {
  assertStructurallySafe(link);
  expect(link).not.toContain('&');
  const { toPart, params, decodeList } = parseMailto(link);
  expect(decodeList(toPart)).toEqual([contactEmail]);
  expect(params.map((p) => p.key)).toEqual(['subject']);
  expect(decodeURIComponent(params[0].value)).toBe(expectedSubject);
}

describe('Property 25: Mailto links are fully percent-encoded', () => {
  it('buildMailto encodes hostile To/BCC/subject and keeps lists intact', () => {
    fc.assert(
      fc.property(addressList(1, 4), addressList(0, 4), hostileString(), (to, bccRaw, subject) => {
        const bcc = bccRaw.filter((b) => !to.includes(b));
        const link = buildMailto({ to, bcc, subject });
        assertStructurallySafe(link);
        const { toPart, params, decodeList } = parseMailto(link);
        const decodedTo = decodeList(toPart);
        expect(decodedTo).toEqual(to);
        const keys = params.map((p) => p.key);
        if (bcc.length === 0) {
          expect(keys).toEqual(['subject']);
          expect(link).not.toContain('&');
        } else {
          expect(keys).toEqual(['bcc', 'subject']);
          const decodedBcc = decodeList(params[0].value);
          expect(decodedBcc).toEqual(bcc);
          for (const b of decodedBcc) expect(decodedTo).not.toContain(b);
        }
        expect(decodeURIComponent(params[params.length - 1].value)).toBe(subject);
      }),
      RUNS,
    );
  });

  it('buildAdoptionContactLink: configured To and BCC decode in order; BCC never in To', () => {
    fc.assert(
      fc.property(addressList(1, 3), addressList(0, 3), (to, bccRaw) => {
        const bcc = bccRaw.filter((b) => !to.includes(b));
        const link = buildAdoptionContactLink({ to, bcc });
        assertStructurallySafe(link);
        const { toPart, params, decodeList } = parseMailto(link);
        const decodedTo = decodeList(toPart);
        expect(decodedTo).toEqual(to);
        if (bcc.length === 0) {
          expect(params.map((p) => p.key)).toEqual(['subject']);
        } else {
          expect(params.map((p) => p.key)).toEqual(['bcc', 'subject']);
          expect(decodeList(params[0].value)).toEqual(bcc);
          for (const b of bcc) expect(decodedTo).not.toContain(b);
        }
      }),
      RUNS,
    );
  });

  it('buildMoreInfoLink: To is exactly Contact_Email, subject is the only parameter', () => {
    fc.assert(
      fc.property(hostileAddress, hostileString(), (contactEmail, name) => {
        const link = buildMoreInfoLink(contactEmail, name);
        assertOnlySubject(link, contactEmail, `${MORE_INFO_SUBJECT_PREFIX}${name}`);
        expect(decodeURIComponent(parseMailto(link).params[0].value)).toBe(`Quiero saber más de ${name}`);
      }),
      RUNS,
    );
  });

  it('buildFosterContactLink: To is exactly Contact_Email, subject "Quiero ser casa de acogida" only', () => {
    fc.assert(
      fc.property(hostileAddress, (contactEmail) => {
        const link = buildFosterContactLink(contactEmail);
        assertOnlySubject(link, contactEmail, 'Quiero ser casa de acogida');
        expect(FOSTER_SUBJECT).toBe('Quiero ser casa de acogida');
      }),
      RUNS,
    );
  });

  it('configured recipients per link', () => {
    const adoption = buildAdoptionContactLink({
      to: ['adopciones.ass@gmail.com'],
      bcc: ['ppp.sensesostre@gmail.com'],
    });
    const a = parseMailto(adoption);
    expect(a.decodeList(a.toPart)).toEqual(['adopciones.ass@gmail.com']);
    expect(a.params[0]).toEqual({ key: 'bcc', value: encodeURIComponent('ppp.sensesostre@gmail.com') });
    expect(a.toPart).not.toContain('ppp.sensesostre');

    fc.assert(
      fc.property(hostileString(), (name) => {
        assertOnlySubject(
          buildMoreInfoLink('ppp.sensesostre@gmail.com', name),
          'ppp.sensesostre@gmail.com',
          `Quiero saber más de ${name}`,
        );
      }),
      RUNS,
    );
    const foster = buildFosterContactLink('ppp.sensesostre@gmail.com');
    assertOnlySubject(foster, 'ppp.sensesostre@gmail.com', 'Quiero ser casa de acogida');
    expect(foster).not.toMatch(/(^|[?&])(bcc|cc)=/i);
  });
});
