import { describe, it, expect } from 'vitest';
import {
  buildMailto,
  genderOf,
  moreInfoLabel,
  buildMoreInfoLink,
  buildFosterContactLink,
  buildAdoptionContactLink,
  buildMoreInfoFormLink,
  ADOPTION_SUBJECT,
} from '../src/domain/contactLinks.js';

const CONTACT = 'ppp.sensesostre@gmail.com';

describe('buildMailto', () => {
  it('encodes addresses and subject and includes bcc', () => {
    expect(buildMailto({ to: ['a@b.com'], bcc: ['c@d.com', 'e@f.com'], subject: 'Hola & adiós' })).toBe(
      'mailto:a%40b.com?bcc=c%40d.com,e%40f.com&subject=Hola%20%26%20adi%C3%B3s',
    );
  });

  it('omits bcc when empty', () => {
    expect(buildMailto({ to: ['a@b.com'], subject: 'x' })).toBe('mailto:a%40b.com?subject=x');
  });

  it('neutralizes header injection characters', () => {
    const url = buildMailto({ to: ['a@b.com\r\ncc:evil@x.com'], subject: 'a?b#c,d\r\nbcc=evil' });
    expect(url).not.toMatch(/[\r\n #]/);
    expect(url.split('?')).toHaveLength(2);
    expect(url).not.toContain('&');
  });

  it('requires at least one recipient', () => {
    expect(() => buildMailto({ to: [], subject: 'x' })).toThrow(TypeError);
  });
});

describe('gender wording', () => {
  it('maps sex values with case, accent and whitespace variants', () => {
    expect(genderOf('hembra')).toBe('feminine');
    expect(genderOf('  HEMBRA ')).toBe('feminine');
    expect(genderOf('Mácho')).toBe('masculine');
    expect(genderOf('otro')).toBe('neutral');
    expect(genderOf(undefined)).toBe('neutral');
  });

  it('builds the labels', () => {
    expect(moreInfoLabel('Hembra', 'Luna')).toBe('Cuéntame más de ella');
    expect(moreInfoLabel('macho', 'Toby')).toBe('Cuéntame más de él');
    expect(moreInfoLabel('', 'Kira')).toBe('Cuéntame más de Kira');
  });
});

describe('specific links', () => {
  it('more info link: To contact only, subject only parameter', () => {
    const url = buildMoreInfoLink(CONTACT, 'Luna Ñ');
    expect(url).toBe('mailto:ppp.sensesostre%40gmail.com?subject=Quiero%20saber%20m%C3%A1s%20de%20Luna%20%C3%91');
    expect(url).not.toMatch(/bcc|cc=/);
  });

  it('foster link: To contact only, fixed subject', () => {
    expect(buildFosterContactLink(CONTACT)).toBe(
      `mailto:ppp.sensesostre%40gmail.com?subject=${encodeURIComponent('Quiero ser casa de acogida')}`,
    );
  });

  it('adoption link keeps the To/BCC split', () => {
    const url = buildAdoptionContactLink({ to: ['adopciones.ass@gmail.com'], bcc: [CONTACT] });
    expect(url).toBe(
      `mailto:adopciones.ass%40gmail.com?bcc=ppp.sensesostre%40gmail.com&subject=${encodeURIComponent(ADOPTION_SUBJECT)}`,
    );
  });
});

describe('buildMoreInfoFormLink (Cuéntame más -> Google Form)', () => {
  const url = 'https://docs.google.com/forms/d/abc/viewform';

  it('pre-fills the percent-encoded dog name when the entry id is known', () => {
    expect(buildMoreInfoFormLink({ url, dogNameEntry: 'entry.123456' }, 'Roïbos & Co')).toBe(
      `${url}?usp=pp_url&entry.123456=Ro%C3%AFbos%20%26%20Co`,
    );
    expect(buildMoreInfoFormLink({ url: `${url}?hl=es`, dogNameEntry: 'entry.1' }, 'Pollito')).toBe(
      `${url}?hl=es&usp=pp_url&entry.1=Pollito`,
    );
  });

  it('keeps the plain form link when the entry id is a placeholder or malformed', () => {
    for (const dogNameEntry of ['entry.PLACEHOLDER', 'entry.1&x=y', '', undefined]) {
      expect(buildMoreInfoFormLink({ url, dogNameEntry }, 'Pollito')).toBe(url);
    }
  });

  it('returns null (mailto fallback) without a usable https form URL', () => {
    expect(buildMoreInfoFormLink(undefined, 'Pollito')).toBeNull();
    expect(buildMoreInfoFormLink({ url: 'https://forms.google.com/PLACEHOLDER' }, 'Pollito')).toBeNull();
    expect(buildMoreInfoFormLink({ url: 'http://example.org/form', dogNameEntry: 'entry.1' }, 'Pollito')).toBeNull();
  });
});
