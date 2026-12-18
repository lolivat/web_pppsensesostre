// Smoke test for the Front_Page renderer. Detailed unit tests and Property 47 live in task 8.12.
import { describe, expect, it } from 'vitest';
import { loadContentConfig } from '../../src/config/content.js';
import { loadPlaceholderConfig } from '../../src/config/placeholders.js';
import { escapeHtml } from '../../src/render/escape.js';
import { renderHomePage } from '../../src/render/renderHome.js';

const content = await loadContentConfig();
const config = await loadPlaceholderConfig({ content });

const heroPhoto = (n) => ({
  path: `images/hero-${n}-1600.jpg`,
  width: 1600,
  height: 1200,
  variants: [
    { width: 800, path: `images/hero-${n}-800.jpg` },
    { width: 1600, path: `images/hero-${n}-1600.jpg` },
  ],
  caption: '',
});

const count = (html, re) => (html.match(re) ?? []).length;
const alt = `alt="${escapeHtml(content.home.heroAlt.text)}"`;

describe('renderHomePage', () => {
  it('renders the carousel with controls, one visible slide and lazy hidden slides for 3 photos', () => {
    const html = renderHomePage({ config, content, heroPhotos: [1, 2, 3].map(heroPhoto) });
    expect(html).toContain('aria-roledescription="carrusel"');
    expect(html).toContain('aria-label="Fotos de nuestros perros"');
    expect(count(html, /<figure class="hero-slide"/g)).toBe(3);
    expect(count(html, /data-carousel-slide[^>]*hidden>/g)).toBe(2);
    expect(count(html, /loading="lazy"/g)).toBe(2);
    expect(html).toContain('srcset="images/hero-1-800.jpg 800w, images/hero-1-1600.jpg 1600w"');
    expect(html).toContain('width="1600" height="1200"');
    expect(count(html, new RegExp(alt, 'g'))).toBe(3);
    for (const label of ['Anterior', 'Pausar', 'Siguiente']) {
      expect(html).toMatch(new RegExp(`<button type="button"[^>]*>${label}</button>`));
    }
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('Foto 1 de 3');
  });

  it('renders one photo as a static image without controls', () => {
    const html = renderHomePage({ config, content, heroPhotos: [heroPhoto(1)] });
    expect(html).not.toContain('aria-roledescription="carrusel"');
    expect(html).not.toContain('<button type="button" data-carousel');
    expect(count(html, /<img [^>]*hero-1-1600\.jpg/g)).toBe(1);
    expect(html).toContain(alt);
  });

  it('renders the placeholder hero without controls when there are no photos', () => {
    const html = renderHomePage({ config, content, heroPhotos: [] });
    expect(html).toContain('src="assets/placeholder-hero.svg"');
    expect(html).not.toContain('data-carousel-controls');
  });

  it('renders the headline, the call to action and no aria-current link', () => {
    const html = renderHomePage({ config, content, heroPhotos: [] });
    expect(html).toContain(`>${escapeHtml(content.home.headline.text)}</h1>`);
    expect(html).toContain(`href="perros.html">${escapeHtml(content.home.cta.text)}</a>`);
    expect(html).not.toContain('aria-current');
    expect(html).not.toContain('borrador');
  });
});
