// Unit tests for the static structure of the generated pages (task 8.3).
// Requirements 5.6, 6.1, 6.4, 7.1, 7.4, 7.5, 7.6, 12.2, 13.1, 13.3, 13.5, 13.6, 13.7, 14.4, 14.15, 14.23,
// 14.24, 14.27, 14.28, 14.29, 14.30, 14.32.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadContentConfig } from '../../src/config/content.js';
import { loadPlaceholderConfig } from '../../src/config/placeholders.js';
import { withExampleValues } from '../helpers/exampleConfig.js';
import { escapeHtml } from '../../src/render/escape.js';
import { renderDogPage, renderDogPages } from '../../src/render/renderDogPage.js';
import { renderFaqPage } from '../../src/render/renderFaq.js';
import { renderHomePage } from '../../src/render/renderHome.js';
import { renderManadaPage } from '../../src/render/renderManada.js';
import { renderAdoptionPage, renderDogCard, renderHelpPage, renderSectionPages } from '../../src/render/renderSections.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const content = await loadContentConfig();
const realConfig = await loadPlaceholderConfig({ content });
// Example values instead of placeholders, so the markup of every link and row can be checked.
const config = withExampleValues(realConfig);

const EXTERNAL = 'target="_blank" rel="noopener noreferrer"';
const VOLUNTEER_URL = 'https://forms.gle/1dnnH9YYvGz8Ch7y8';

const photo = (slug) => ({
  path: `images/${slug}-1-800.jpg`,
  width: 800,
  height: 1000,
  variants: [{ width: 400, path: `images/${slug}-1-400.jpg` }],
});
const base = { breed: 'Cruce', size: 'grande', timeRange: '3-5y', arrivalYear: 2021, videos: [], instagram: null, description: 'Bueno' };
const withAge = { ...base, id: '1', slug: 'roibos', name: 'Roïbos', sex: 'macho', age: 8, photos: [photo('roibos')] };
const withoutAge = { ...base, id: '2', slug: 'luna', name: 'Luna', sex: 'hembra', age: null, photos: [] };
const dogs = [withAge, withoutAge];

/** Every page of the generated site with sample data. */
function renderSite() {
  return {
    'index.html': renderHomePage({ config, content, heroPhotos: [] }),
    'manada.html': renderManadaPage({ config, content, volunteerPhotos: [] }),
    ...renderSectionPages({ dogs, config, content }),
    'faq.html': renderFaqPage({ config, content }),
    ...renderDogPages({ dogs, config, content }),
  };
}

const anchors = (html) => html.match(/<a [^>]*>/g) ?? [];
const block = (html, type) => {
  const re =
    type === 'merch'
      ? /<section class="band light help-merch"[\s\S]*?<\/section>/
      : new RegExp(`<details class="faq-item help-item help-type-${type}"[\\s\\S]*?</details>`);
  const m = html.match(re);
  return m ? m[0] : '';
};

describe('Filter_Panel (Requirements 6.1, 6.4)', () => {
  const html = renderSectionPages({ dogs, config, content })['perros.html'];

  it('has the sex, size and time range filters', () => {
    for (const name of ['sex', 'size', 'timeRange']) expect(html).toContain(`<select id="filter-`);
    expect(html.match(/<select /g)).toHaveLength(3);
    expect(html).toContain('name="sex"');
    expect(html).toContain('name="size"');
    expect(html).toContain('name="timeRange"');
  });

  it('lists the four year-based ranges in order', () => {
    const select = html.match(/<select id="filter-time-range"[\s\S]*?<\/select>/)[0];
    const labels = [...select.matchAll(/<option value="[^"]+">([^<]+)<\/option>/g)].map((m) => m[1]);
    expect(labels).toEqual(['Menos de 1 año', '1-2 años', '3-5 años', 'Más de 5 años']);
  });
});

describe('Dog_Card and Dog_Page age (Requirement 5.6)', () => {
  it('shows the age only when present on the Dog_Card', () => {
    expect(renderDogCard(withAge)).toContain('<span class="card-details">8 años</span>');
    expect(renderDogCard(withoutAge)).not.toContain('card-details');
    expect(renderDogCard({ ...withAge, age: 1 })).toContain('>1 año<');
  });

  it('shows the age only when present on the Dog_Page', () => {
    expect(renderDogPage({ dog: withAge, config, content })).toContain('<dt>Edad</dt><dd>8 años</dd>');
    expect(renderDogPage({ dog: withoutAge, config, content })).not.toContain('<dt>Edad</dt>');
  });

  it('links the Dog_Page "Quiero adoptar" button to the Adoption_Form_URL in a new tab (7.5)', () => {
    const html = renderDogPage({ dog: withAge, config, content });
    expect(html).toContain(`href="${escapeHtml(config.forms.adoption)}" ${EXTERNAL}>Quiero adoptar</a>`);
  });
});

describe('Adoption page (Requirements 13.1, 13.3, 13.5 to 13.7)', () => {
  const html = renderAdoptionPage({ config, content });

  it('has an ordered list of at most 5 steps, each with a title and description', () => {
    const steps = html.match(/<ol class="steps">([\s\S]*?)<\/ol>/)[1];
    const items = steps.match(/<li>/g) ?? [];
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThanOrEqual(5);
    expect(steps.match(/<h2>/g)).toHaveLength(items.length);
    expect(steps.match(/<p>/g)).toHaveLength(items.length);
  });

  it('never embeds the form (no iframe, frame-src none) to avoid Google cookies', () => {
    expect(html).not.toContain('<iframe');
    expect(html).toContain("frame-src 'none'");
    expect(html).not.toContain('docs.google.com https');
  });

  it('shows the visible "Quiero adoptar" fallback link opening in a new tab', () => {
    expect(html).toContain(`href="${escapeHtml(config.forms.adoption)}" ${EXTERNAL}>Quiero adoptar</a>`);
  });

  it('has the adoption contact mailto To adopciones.ass@gmail.com with BCC ppp.sensesostre@gmail.com', () => {
    const a = anchors(html).find((tag) => tag.includes('href="mailto:adopciones'));
    expect(a).toBeDefined();
    const href = a.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&');
    const url = new URL(href);
    expect(decodeURIComponent(url.pathname)).toBe('adopciones.ass@gmail.com');
    expect(url.searchParams.get('bcc')).toBe('ppp.sensesostre@gmail.com');
    expect(url.searchParams.has('cc')).toBe(false);
  });

  it('renders only a link for any adoption URL', () => {
    for (const adoption of ['https://forms.gle/abc', 'https://docs.google.com/document/d/x/edit', 'https://example.org/forms/x']) {
      const other = { ...config, forms: { ...config.forms, adoption } };
      const page = renderAdoptionPage({ config: other, content });
      expect(page, adoption).not.toContain('<iframe');
      expect(page, adoption).toContain(`href="${escapeHtml(adoption)}" ${EXTERNAL}>Quiero adoptar</a>`);
    }
  });
});

describe('How_To_Help page (Requirements 14.4, 14.15, 14.23, 14.24, 14.27 to 14.30, 14.32)', () => {
  const html = renderHelpPage({ config, content });
  const titles = [...html.matchAll(/<details class="faq-item help-item [^"]+"[^>]*><summary><span class="help-summary"><strong>([^<]+)<\/strong>/g)].map((m) => m[1]);

  it('has the accordion order Acoge, Adopta, Dona, Amazon wish list, Ven a ayudar, then the merch section', () => {
    expect(titles).toEqual(['Acoge', 'Adopta', 'Dona', 'Lista de deseos de Animals Sense Sostre', 'Ven a ayudar']);
    expect(html.indexOf('help-merch')).toBeGreaterThan(html.lastIndexOf('<details'));
    expect(html).toContain('<h2 id="t-merch" class="big">Merchandising</h2>');
  });

  it('uses the FAQ accordion markup: collapsed <details> with bold title and brief summary', () => {
    expect(html).toContain('<div class="faq help-accordion">');
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html).toContain(
      '<summary><span class="help-summary"><strong>Acoge</strong>: abre tu casa a un perro mientras encuentra su familia definitiva</span></summary>',
    );
    const acoge = block(html, 'acoge');
    expect(acoge).toContain('Unas semanas en un hogar le cambian la vida');
    expect(acoge).toContain('gastos veterinarios y médicos');
    expect(acoge).toContain('alimentación especial');
  });

  it('keeps the Bizum and IBAN copy buttons inside the Dona accordion item', () => {
    const dona = block(html, 'donate');
    expect(dona).toContain('data-copy-target="bizum-identifier"');
    expect(dona).toContain('data-copy-target="bank-iban"');
  });

  it('has the Dona sub-blocks in the order Bizum, transferencia, Material', () => {
    const dona = block(html, 'donate');
    const order = ['help-bizum', 'help-bank', 'help-material'].map((c) => dona.indexOf(`help-sub ${c}`));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(dona).toContain('<h3>Bizum</h3>');
    expect(dona).toContain('<h3>Transferencia</h3>');
    expect(dona).toContain('<h3>Material</h3>');
  });

  it('lists the Material_Items in configuration order', () => {
    const list = html.match(/<ul class="material-list">([\s\S]*?)<\/ul>/)[1];
    const items = [...list.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]);
    expect(items).toEqual(content.help.dona.material.items.map((item) => escapeHtml(item.text)));
  });

  it('has the Acoge mailto with subject "Quiero ser casa de acogida" and the foster form link', () => {
    const acoge = block(html, 'acoge');
    const mail = anchors(acoge).find((tag) => tag.includes('mailto:'));
    const url = new URL(mail.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
    expect(decodeURIComponent(url.pathname)).toBe(config.contact.email);
    expect(url.searchParams.get('subject')).toBe('Quiero ser casa de acogida');
    expect(url.searchParams.has('bcc')).toBe(false);
    expect(acoge).toContain(`href="${escapeHtml(config.forms.foster)}" ${EXTERNAL}>`);
  });

  it('links Adopta to adopta.html in the same tab', () => {
    const tag = anchors(html).find((a) => a.includes('href="adopta.html"') && !a.includes('aria-current') && a.includes('btn'));
    expect(tag).toBeDefined();
    expect(tag).not.toContain('target=');
  });

  it('has the three merch boxes (sudaderas, calendarios, tote bags) with image, title and a buy link in a new tab', () => {
    const merch = block(html, 'merch');
    const titles = [...merch.matchAll(/<li class="merch-card"><img [^>]*alt="[^"]+"[^>]*><h3>([^<]+)<\/h3>/g)].map((m) => m[1]);
    expect(titles).toEqual(['Sudaderas', 'Calendarios', 'Tote bags']);
    for (const label of ['sudaderas', 'calendarios', 'tote bags']) {
      expect(merch).toMatch(new RegExp(`<a [^>]*${EXTERNAL}>Comprar ${label}</a>`));
    }
  });

  it('links the Amazon wish list block to the Amazon_Wishlist_URL', () => {
    expect(html).toContain(`href="${escapeHtml(config.amazonWishlist.url)}" ${EXTERNAL}>`);
  });

  it('links "Ven al refugio" to the Volunteer_Form_URL in a new tab', () => {
    expect(config.forms.volunteer).toBe(VOLUNTEER_URL);
    expect(html).toContain(`href="${VOLUNTEER_URL}" ${EXTERNAL}>Ven al refugio</a>`);
  });
});

describe('Placeholder values are hidden (owner decision D5)', () => {
  const help = renderHelpPage({ config: realConfig, content });
  const site = {
    'ayuda.html': help,
    'manada.html': renderManadaPage({ config: realConfig, content, volunteerPhotos: [] }),
    'index.html': renderHomePage({ config: realConfig, content, heroPhotos: [] }),
  };

  it('renders no link, IBAN or Bizum value that is still a placeholder', () => {
    for (const [name, html] of Object.entries(site)) {
      expect(html, name).not.toContain('PLACEHOLDER'); // asset file names like placeholder-logo.svg are fine
      expect(html, name).not.toContain('(placeholder)');
      expect(html, name).not.toContain('tiktok.com');
    }
  });

  it('shows the merch boxes without buy links, hides the Bizum and bank rows, keeps the material list and the foster mailto', () => {
    expect(help.match(/<li class="merch-card">/g)).toHaveLength(3);
    expect(help).not.toContain('>Comprar ');
    expect(help).not.toContain('help-bizum');
    expect(help).not.toContain('help-bank');
    expect(help).toContain('help-material');
    expect(help).toContain('Quiero%20ser%20casa%20de%20acogida');
  });

  it('shows the real Instagram link', () => {
    expect(site['manada.html']).toContain('https://www.instagram.com/ppp.sensesostre/');
  });
});

describe('Whole generated site', () => {
  const site = renderSite();

  it('opens every Google Form link in a new tab (Requirements 7.1, 7.4, 7.6)', () => {
    const formUrls = [config.forms.adoption, config.forms.foster, config.forms.volunteer, config.moreInfoForm.url].map(escapeHtml);
    const seen = new Set();
    for (const [name, html] of Object.entries(site)) {
      for (const tag of anchors(html)) {
        const href = tag.match(/href="([^"]*)"/)?.[1] ?? '';
        if (/docs\.google\.com\/forms|forms\.gle|forms\.google\.com/.test(href)) {
          expect(formUrls, `${name}: ${tag}`).toContain(href);
          expect(tag, name).toContain(EXTERNAL);
          seen.add(href);
        }
      }
    }
    expect([...seen].sort()).toEqual([...formUrls].sort());
  });

  it('has the logo file and every header references it (Requirement 12.2 layout)', () => {
    expect(existsSync(path.join(ROOT, config.logoPath))).toBe(true);
    for (const [name, html] of Object.entries(site)) {
      const prefix = name.startsWith('dogs/') ? '../' : '';
      const header = html.match(/<header[\s\S]*?<\/header>/)[0];
      expect(header, name).toContain(`<img src="${prefix}${config.logoPath}"`);
    }
  });

  it('never contains "Échanos una pata" or "Ellos te esperan" (Requirement 12.2)', async () => {
    const banned = ['Échanos una pata', 'Ellos te esperan'];
    const texts = { ...site };
    for (const file of await readdir(path.join(ROOT, 'config'))) {
      if (file.endsWith('.json')) texts[`config/${file}`] = await readFile(path.join(ROOT, 'config', file), 'utf8');
    }
    for (const file of await readdir(path.join(ROOT, 'src', 'client'))) {
      if (/\.(js|css)$/.test(file)) texts[`src/client/${file}`] = await readFile(path.join(ROOT, 'src', 'client', file), 'utf8');
    }
    for (const [name, text] of Object.entries(texts)) {
      const lower = text.normalize('NFC').toLowerCase();
      for (const phrase of banned) expect(lower.includes(phrase.toLowerCase()), `${name} contains "${phrase}"`).toBe(false);
    }
    expect(config.navLabels.help).toBe('Ayúdanos');
    expect(config.navLabels.dogs).toBe('Nuestros peludos');
  });
});
