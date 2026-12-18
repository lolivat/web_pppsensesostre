// Front_Page renderer: index.html (design component 12, Requirement 23).
// Pure function returning an HTML string. Content_Config texts are escaped (Requirement 26.1).
//
// Markup contract with src/client/app.js (task 9.2). Only rendered with 2 or more Hero_Photos:
//   section#hero-carousel.hero[data-carousel]           carousel root (focus/pointer pause target)
//     figure.hero-slide[data-carousel-slide]            one per Hero_Photo; all but the first `hidden`
//     div#hero-controls.hero-controls[data-carousel-controls][hidden]
//                                                       controls group, hidden until app.js removes `hidden`
//       button[data-carousel-prev]   "Anterior"
//       button[data-carousel-pause]  "Pausar" (app.js toggles text and aria-label to "Reanudar")
//       button[data-carousel-next]   "Siguiente"
//       span#hero-status.hero-status[data-carousel-status][aria-live="polite"]  "Foto {n} de {N}"
// With one Hero_Photo the page shows figure.hero-static > img; with none, figure.hero-static >
// img of assets/placeholder-hero.svg. Neither has [data-carousel] nor controls, so the page stays static.
// Without JavaScript only the first slide is visible (the others carry `hidden`), Requirement 23.14.

import { renderLayout } from './layout.js';
import { renderPhotoImg } from './renderSections.js';
import { resolveTextKey, t } from './text.js';

export const PLACEHOLDER_HERO_IMAGE = Object.freeze({ path: 'assets/placeholder-hero.svg', width: 1600, height: 1200 });
export const HERO_LABEL = 'Fotos de nuestros perros';
const HERO_SIZES = '(min-width: 900px) 50vw, 100vw';

/** "Foto 2 de 5" (live status of the Hero_Carousel). */
export function heroStatusText(index, count) {
  return `Foto ${index + 1} de ${count}`;
}

/** Plain (unescaped) text of a Content_Entry; t() validates the key and throws ConfigError when missing. */
function rawText(content, key) {
  t(content, key);
  return resolveTextKey(content, key).text;
}

function renderCarousel(photos, alt) {
  const count = photos.length;
  const slides = photos.map((photo, i) => {
    const hidden = i === 0 ? '' : ' hidden';
    const img = renderPhotoImg(photo, { alt, sizes: HERO_SIZES, lazy: i !== 0 });
    return (
      `<figure class="hero-slide" data-carousel-slide aria-roledescription="diapositiva" ` +
      `aria-label="${i + 1} de ${count}"${hidden}>${img}</figure>`
    );
  });
  return [
    `<section class="hero" id="hero-carousel" data-carousel aria-roledescription="carrusel" aria-label="${HERO_LABEL}">`,
    ...slides,
    '<div class="hero-controls" id="hero-controls" data-carousel-controls role="group" aria-label="Controles del carrusel" hidden>',
    '<button type="button" data-carousel-prev aria-controls="hero-carousel">Anterior</button>',
    '<button type="button" data-carousel-pause aria-label="Pausar">Pausar</button>',
    '<button type="button" data-carousel-next aria-controls="hero-carousel">Siguiente</button>',
    `<span class="hero-status" id="hero-status" data-carousel-status aria-live="polite" aria-atomic="true">${heroStatusText(0, count)}</span>`,
    '</div>',
    '</section>',
  ].join('\n');
}

function renderStatic(photo, alt, sizes) {
  return `<figure class="hero-static">${renderPhotoImg(photo, { alt, sizes, lazy: false })}</figure>`;
}

/**
 * Hero block: carousel for 2+ photos, static image for 1, placeholder for 0 (Requirements 23.4 to 23.6).
 * @param {object[]} photos SitePhotos `{ path, width, height, variants, caption }`, paths relative to dist/.
 * @param {string} alt Plain alt text (escaped by renderPhotoImg).
 */
export function renderHero(photos, alt) {
  const list = Array.isArray(photos) ? photos : [];
  if (list.length >= 2) return renderCarousel(list, alt);
  if (list.length === 1) return renderStatic(list[0], alt, HERO_SIZES);
  return renderStatic(PLACEHOLDER_HERO_IMAGE, alt);
}

/**
 * index.html: Hero_Carousel, headline `home.headline` and call to action to perros.html (`home.cta`).
 * @param {{ config: object, content: object, heroPhotos?: object[] }} params
 * @returns {string}
 */
export function renderHomePage({ config, content, heroPhotos = [] }) {
  const alt = rawText(content, 'home.heroAlt');
  const main = [
    '<section class="band dark" aria-labelledby="t-home"><div class="wrap home">',
    renderHero(heroPhotos, alt),
    '<div class="home-intro">',
    `<h1 id="t-home" class="big">${t(content, 'home.headline')}</h1>`,
    `<a class="cta btn btn-solid" href="perros.html">${t(content, 'home.cta')}</a>`,
    '</div>',
    '</div></section>',
  ].join('\n');
  return renderLayout({ title: '', currentSection: null, rootPrefix: '', config, content, frameOrigins: [], main });
}
