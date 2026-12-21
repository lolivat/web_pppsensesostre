// Smoke test for the Dog_Page renderer with sample data. Detailed properties live in task 8.6.
import { describe, expect, it } from 'vitest';
import { loadContentConfig } from '../../src/config/content.js';
import { loadPlaceholderConfig } from '../../src/config/placeholders.js';
import { renderDogPages } from '../../src/render/renderDogPage.js';

const content = await loadContentConfig();
const config = await loadPlaceholderConfig({ content });

const photo = (slug, n) => ({
  path: `images/${slug}-${n}-800.jpg`,
  width: 800,
  height: 600,
  variants: [
    { width: 400, path: `images/${slug}-${n}-400.jpg` },
    { width: 800, path: `images/${slug}-${n}-800.jpg` },
  ],
});

const base = { breed: 'Cruce', size: 'grande', timeRange: '3-5y', arrivalYear: 2021, videos: [], instagram: null };
const dogs = [
  {
    ...base,
    id: '1',
    slug: 'roibos',
    name: 'Roïbos',
    sex: 'macho',
    age: 8,
    description: 'Le encanta jugar',
    photos: [photo('roibos', 1), photo('roibos', 2), photo('roibos', 3)],
    videos: [
      { path: 'videos/roibos-1.mp4', mimeType: 'video/mp4', sizeBytes: 10 },
      { path: 'videos/roibos-2.webm', mimeType: 'video/webm', sizeBytes: 10 },
    ],
    instagram: 'https://www.instagram.com/p/ABC123/',
  },
  { ...base, id: '2', slug: 'luna', name: 'Luna <b>', sex: 'hembra', age: null, description: 'Necesita ser hija única', photos: [photo('luna', 1)] },
  { ...base, id: '3', slug: 'nala', name: 'Nala', sex: '', age: 2, description: 'Tranquila', photos: [] },
];

const withEmbeds = (enabled) => ({ ...config, instagram: { ...config.instagram, embedsEnabled: enabled } });

describe('Dog_Page smoke test', () => {
  const pages = renderDogPages({ dogs, config: withEmbeds(true), content });

  it('renders one page per dog with the shared layout and root prefix', () => {
    expect(Object.keys(pages)).toEqual(['dogs/roibos.html', 'dogs/luna.html', 'dogs/nala.html']);
    for (const [name, html] of Object.entries(pages)) {
      expect(html, name).toContain('<html lang="es">');
      expect(html, name).toContain('<a href="../perros.html" aria-current="page">');
      expect(html, name).toContain('href="../styles.css"');
      expect(html, name).toContain('class="back-link" href="../perros.html"');
      expect(html, name).toContain('En el refugio desde 2021');
      expect(html, name).toContain('href="https://docs.google.com/forms/');
      expect(html, name).toContain('target="_blank" rel="noopener noreferrer">Quiero adoptar</a>');
      expect(html, name).not.toMatch(/\d{2}\/\d{2}\/\d{4}|<style|style="|<script>|bcc=/);
    }
  });

  it('renders a gallery with controls, videos and the Instagram iframe for a multi-photo dog', () => {
    const html = pages['dogs/roibos.html'];
    expect(html).toContain('<h1 id="dog-name" class="dog-name">Roïbos</h1>');
    expect(html).toContain('data-gallery');
    expect(html.match(/data-gallery-slide/g)).toHaveLength(3);
    expect(html.match(/data-gallery-thumb=/g)).toHaveLength(3);
    expect(html).toContain('data-gallery-prev');
    expect(html).toContain('data-gallery-next');
    expect(html).toContain('Foto 1 de 3');
    expect(html).toContain('srcset="../images/roibos-1-400.jpg 400w, ../images/roibos-1-800.jpg 800w"');
    expect(html).toContain('<dt>Edad</dt><dd>8 años</dd>');
    expect(html).toContain('<dt>Raza</dt><dd>Cruce</dd>');
    expect(html).toContain('<dt>Sexo</dt><dd>Macho</dd>');
    expect(html).toContain('Le encanta jugar');
    expect(html).toContain('<video class="dog-video" controls preload="metadata" playsinline');
    expect(html).toContain('<source src="../videos/roibos-2.webm" type="video/webm">');
    expect(html).toContain(`href="${config.moreInfoForm.url}" target="_blank" rel="noopener noreferrer">Cuéntame más de él</a>`);
    expect(html).toMatch(/<iframe src="https:\/\/www\.instagram\.com\/p\/ABC123\/embed"[^>]*sandbox="[^"]+"[^>]*referrerpolicy="no-referrer"/);
    expect(html).toContain('frame-src https://www.instagram.com');
    for (const img of html.match(/<img [^>]*>/g).filter((tag) => tag.includes('images/roibos'))) {
      expect(img).toContain('Roïbos');
    }
  });

  it('links "Cuéntame más" to the Google Form with the dog name pre-filled, or to mailto without a form', () => {
    const form = { url: 'https://docs.google.com/forms/d/abc/viewform', dogNameEntry: 'entry.42' };
    const prefilled = renderDogPages({ dogs, config: { ...config, moreInfoForm: form }, content })['dogs/roibos.html'];
    expect(prefilled).toContain(
      'href="https://docs.google.com/forms/d/abc/viewform?usp=pp_url&amp;entry.42=Ro%C3%AFbos" target="_blank" rel="noopener noreferrer">Cuéntame más de él</a>',
    );
    const { moreInfoForm, ...noForm } = config;
    const mail = renderDogPages({ dogs, config: noForm, content })['dogs/roibos.html'];
    expect(mail).toContain('href="mailto:ppp.sensesostre%40gmail.com?subject=Quiero%20saber%20m%C3%A1s%20de%20Ro%C3%AFbos">Cuéntame más de él</a>');
  });

  it('renders a single static image without gallery controls for a one-photo dog', () => {
    const html = pages['dogs/luna.html'];
    expect(html).toContain('<figure class="dog-photo"><img src="../images/luna-1-800.jpg"');
    expect(html).not.toMatch(/data-gallery|gallery-controls|class="thumbs"|<video|<iframe/);
    expect(html).toContain('Luna &lt;b&gt;');
    expect(html).not.toContain('Luna <b>');
    expect(html).not.toContain('<dt>Edad</dt>');
    expect(html).toContain('>Cuéntame más de ella</a>');
    expect(html).toContain("frame-src 'none'");
  });

  it('renders the placeholder and the neutral label for a dog without photos or known sex', () => {
    const html = pages['dogs/nala.html'];
    expect(html).toContain('src="../assets/placeholder-dog.svg"');
    expect(html).toContain('>Cuéntame más de Nala</a>');
    expect(html).toContain('<dt>Edad</dt><dd>2 años</dd>');
  });

  it('omits the Instagram iframe when embeds are disabled', () => {
    const html = renderDogPages({ dogs: [dogs[0]], config: withEmbeds(false), content })['dogs/roibos.html'];
    expect(html).not.toContain('<iframe');
    expect(html).toContain("frame-src 'none'");
  });
});
