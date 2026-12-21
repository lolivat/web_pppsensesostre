// Smoke test for the shared layout and the perros / adopta / ayuda renderers with sample data.
// Detailed rendering properties and unit tests live in tasks 8.2 to 8.4 and 8.8 to 8.10.
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContentConfig } from '../../src/config/content.js';
import { loadPlaceholderConfig } from '../../src/config/placeholders.js';
import { withExampleValues } from '../helpers/exampleConfig.js';
import { ConfigError } from '../../src/errors.js';
import { escapeHtml } from '../../src/render/escape.js';
import { renderSectionPages } from '../../src/render/renderSections.js';
import { copyStaticAssets } from '../../src/render/staticAssets.js';
import { t } from '../../src/render/text.js';

const content = await loadContentConfig();
const config = withExampleValues(await loadPlaceholderConfig({ content }));

const photo = (slug) => ({
  path: `images/${slug}-1-800.jpg`,
  width: 800,
  height: 1000,
  variants: [
    { width: 400, path: `images/${slug}-1-400.jpg` },
    { width: 800, path: `images/${slug}-1-800.jpg` },
  ],
});

const dogs = [
  { name: 'Roïbos', slug: 'roibos', sex: 'macho', size: 'grande', age: 8, timeRange: '3-5y', photos: [photo('roibos')], videos: [] },
  { name: 'Luna <b>', slug: 'luna-b', sex: 'hembra', size: 'mediano', age: null, timeRange: '<1y', photos: [], videos: [] },
];

describe('escapeHtml and t', () => {
  it('escapes markup characters and the Draft_Status is not returned', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
    expect(t({ a: { text: '<i>', status: 'borrador' } }, 'a')).toBe('&lt;i&gt;');
  });

  it('throws ConfigError naming a missing key', () => {
    expect(() => t({}, 'home.headline')).toThrow(ConfigError);
    expect(() => t({}, 'home.headline')).toThrow(/home\.headline/);
  });
});

describe('section pages smoke test', () => {
  const pages = renderSectionPages({ dogs, config, content });

  it('renders the three pages with the shared layout', () => {
    for (const [name, html] of Object.entries(pages)) {
      expect(html, name).toContain('<html lang="es">');
      expect(html, name).toContain('http-equiv="Content-Security-Policy"');
      expect(html, name).toContain('<nav id="site-nav"');
      expect(html, name).toContain('aria-controls="site-nav"');
      expect(html, name).toContain('Animals Sense Sostre');
      expect(html, name).not.toMatch(/<style|style="|<script>|borrador|revisado/);
    }
    expect(pages['perros.html']).toContain('<a href="perros.html" aria-current="page">');
    expect(pages['ayuda.html']).toContain('<a href="ayuda.html" aria-current="page">');
  });

  it('lists the dogs tab before the people tab in the navigation (owner request 2026-12)', () => {
    const nav = pages['ayuda.html'].match(/<nav id="site-nav"[\s\S]*?<\/nav>/)[0];
    const hrefs = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(['perros.html', 'manada.html', 'adopta.html', 'ayuda.html', 'faq.html']);
    expect(nav.indexOf('Nuestros peludos')).toBeLessThan(nav.indexOf('Las personas'));
  });

  it('renders the catalog cards, filters and escaped names', () => {
    const html = pages['perros.html'];
    expect(html).toContain('href="dogs/roibos.html"');
    expect(html).toContain('srcset="images/roibos-1-400.jpg 400w, images/roibos-1-800.jpg 800w"');
    expect(html).toContain('alt="Foto de Roïbos"');
    expect(html).toContain('8 años');
    expect(html).toContain('Luna &lt;b&gt;');
    expect(html).not.toContain('Luna <b>');
    expect(html).toContain('assets/placeholder-dog.svg');
    expect(html).toContain('data-time-range="&lt;1y"');
    expect(html).toContain('Más de 5 años');
    expect(html).toMatch(/<p class="no-results"[^>]*hidden/);
    expect(html).toContain("frame-src 'none'");
  });

  it('renders the adoption form link (no iframe) and contact mailto', () => {
    const html = pages['adopta.html'];
    expect(html).toContain("frame-src 'none'");
    expect(html).not.toContain('<iframe');
    expect(html).toContain('target="_blank" rel="noopener noreferrer">Quiero adoptar</a>');
    expect(html).toContain('mailto:adopciones.ass%40gmail.com?bcc=ppp.sensesostre%40gmail.com&amp;subject=');
  });

  it('renders no iframe when the adoption URL is not a Google Form', () => {
    const other = { ...config, forms: { ...config.forms, adoption: 'https://forms.gle/abc' } };
    const html = renderSectionPages({ dogs, config: other, content })['adopta.html'];
    expect(html).not.toContain('<iframe');
    expect(html).toContain("frame-src 'none'");
  });

  it('renders the help blocks in configuration order', () => {
    const html = pages['ayuda.html'];
    const order = ['help-item help-type-acoge', 'help-item help-type-links', 'help-item help-type-donate', 'help-merch'].map((c) => html.indexOf(c));
    expect(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1]))).toBe(true);
    expect(html).toContain('mailto:ppp.sensesostre%40gmail.com?subject=Quiero%20ser%20casa%20de%20acogida');
    expect(html).toContain('<a class="btn btn-solid" href="adopta.html">');
    expect(html).toContain('data-copy-target="bizum-identifier"');
    expect(html).toContain('data-copy-target="bank-iban"');
    expect(html).toContain('<ul class="material-list">');
    expect(html).toContain('Donar por Bizum');
    expect(html).toContain('href="https://forms.gle/1dnnH9YYvGz8Ch7y8" target="_blank" rel="noopener noreferrer">Ven al refugio</a>');
    for (const label of ['sudaderas', 'calendarios', 'tote bags']) expect(html).toContain(`>Comprar ${label}</a>`);
  });
});

describe('copyStaticAssets', () => {
  it('copies assets, styles and client modules into the output directory', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ppp-dist-'));
    try {
      const copied = await copyStaticAssets(dir);
      expect(copied).toEqual(expect.arrayContaining(['assets/placeholder-logo.svg', 'styles.css', 'carousel.js', 'applyFilters.js']));
      expect(await readdir(path.join(dir, 'assets'))).toContain('placeholder-dog.svg');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
