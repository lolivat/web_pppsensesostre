// Dog_Page renderer: dogs/{slug}.html (design component 12, Requirements 5.4, 15, 16, 17.2, 17.7,
// 20.2, 20.14). Pure functions returning HTML strings; every Data_Sheet value is escaped.
//
// Markup contract with src/client/app.js (gallery and Instagram fallback):
//   div.gallery#gallery[data-gallery]                    only when the dog has more than one photo
//     div.gallery-main#gallery-main
//       figure.gallery-slide[data-gallery-slide][data-index="i"]   (all but the first carry `hidden`)
//     div.gallery-controls
//       button[type=button][data-gallery-prev]  "Anterior"
//       p.gallery-status[data-gallery-status][aria-live=polite]  "Foto 1 de N"
//       button[type=button][data-gallery-next]  "Siguiente"
//     ul.thumbs > li > button[type=button][data-gallery-thumb="i"] (aria-current="true" on the first)
//   figure.dog-photo > img                               exactly one photo (or the placeholder): no controls
//   div.instagram-embed[data-instagram-embed] > iframe   only when embeds are enabled and the URL is valid

import { buildMoreInfoFormLink, buildMoreInfoLink, moreInfoLabel } from '../domain/contactLinks.js';
import { parseInstagramPostUrl } from '../security/urlPolicy.js';
import { escapeHtml } from './escape.js';
import { EXTERNAL_LINK_ATTRS, FRAME_ORIGINS, renderLayout } from './layout.js';
import { formatAge, PLACEHOLDER_DOG_IMAGE, renderPhotoImg } from './renderSections.js';

const ROOT = '../';
const MAIN_SIZES = '(min-width: 900px) 42vw, 100vw';
const THUMB_SIZES = '(min-width: 900px) 10vw, 25vw';
const SEX_LABELS = Object.freeze({ macho: 'Macho', hembra: 'Hembra' });
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);

const hasAge = (dog) => Number.isInteger(dog.age) && dog.age >= 0;
const photosOf = (dog) => (Array.isArray(dog.photos) ? dog.photos : []);
const videosOf = (dog) => (Array.isArray(dog.videos) ? dog.videos : []).filter((v) => VIDEO_TYPES.has(v.mimeType));

function renderGallery(dog, photos) {
  const n = photos.length;
  const name = escapeHtml(dog.name);
  const slides = photos.map((photo, i) => {
    const img = renderPhotoImg(photo, {
      alt: `Foto ${i + 1} de ${dog.name}`,
      rootPrefix: ROOT,
      sizes: MAIN_SIZES,
      lazy: i > 0,
    });
    const hidden = i > 0 ? ' hidden' : '';
    return `<figure class="gallery-slide" data-gallery-slide data-index="${i}"${hidden}>${img}</figure>`;
  });
  const thumbs = photos.map((photo, i) => {
    const img = renderPhotoImg(photo, { alt: `Ver foto ${i + 1} de ${dog.name}`, rootPrefix: ROOT, sizes: THUMB_SIZES });
    const current = i === 0 ? ' aria-current="true"' : '';
    return `<li><button type="button" data-gallery-thumb="${i}" aria-controls="gallery-main"${current}>${img}</button></li>`;
  });
  return [
    `<div class="gallery" id="gallery" data-gallery aria-roledescription="galería" aria-label="Fotos de ${name}">`,
    `<div class="gallery-main" id="gallery-main">${slides.join('')}</div>`,
    '<div class="gallery-controls">',
    '<button type="button" data-gallery-prev aria-controls="gallery-main">Anterior</button>',
    `<p class="gallery-status" data-gallery-status aria-live="polite">Foto 1 de ${n}</p>`,
    '<button type="button" data-gallery-next aria-controls="gallery-main">Siguiente</button>',
    '</div>',
    `<ul class="thumbs" aria-label="Todas las fotos de ${name}">${thumbs.join('')}</ul>`,
    '</div>',
  ].join('\n');
}

/** Photos: gallery for more than one photo, a static image for one, the placeholder for none (15.4, 15.7). */
export function renderDogPhotos(dog) {
  const photos = photosOf(dog);
  if (photos.length > 1) return renderGallery(dog, photos);
  const img =
    photos.length === 1
      ? renderPhotoImg(photos[0], { alt: `Foto de ${dog.name}`, rootPrefix: ROOT, sizes: MAIN_SIZES, lazy: false })
      : renderPhotoImg(PLACEHOLDER_DOG_IMAGE, { alt: `${dog.name}: foto no disponible`, rootPrefix: ROOT, lazy: false });
  return `<figure class="dog-photo">${img}</figure>`;
}

/** One <video controls> per mp4/webm video (Requirement 17.2). */
export function renderDogVideos(dog) {
  const videos = videosOf(dog);
  if (videos.length === 0) return '';
  const items = videos.map(
    (video, i) =>
      `<video class="dog-video" controls preload="metadata" playsinline aria-label="${escapeHtml(`Vídeo ${i + 1} de ${dog.name}`)}">` +
      `<source src="${escapeHtml(ROOT + video.path)}" type="${escapeHtml(video.mimeType)}">` +
      'Tu navegador no puede reproducir este vídeo.</video>',
  );
  return `<div class="dog-videos">${items.join('\n')}</div>`;
}

/** Instagram embed URL, or null when embeds are disabled or the dog has no valid post URL (17.7). */
export function dogInstagramEmbedUrl(dog, config) {
  if (config?.instagram?.embedsEnabled !== true) return null;
  const parsed = parseInstagramPostUrl(dog.instagram);
  return parsed.valid ? parsed.embedUrl : null;
}

function renderInstagram(dog, embedUrl) {
  return (
    '<div class="instagram-embed" data-instagram-embed>' +
    `<iframe src="${escapeHtml(embedUrl)}" title="${escapeHtml(`Publicación de Instagram de ${dog.name}`)}" ` +
    'sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="no-referrer" loading="lazy" height="640">' +
    '</iframe></div>'
  );
}

const fact = (label, value) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`;

function renderFacts(dog) {
  const rows = [];
  if (dog.breed) rows.push(fact('Raza', dog.breed));
  rows.push(fact('Sexo', SEX_LABELS[dog.sex] ?? dog.sex));
  if (hasAge(dog)) rows.push(fact('Edad', formatAge(dog.age)));
  rows.push(fact('Tamaño', dog.size));
  return `<dl class="facts">${rows.join('')}</dl>`;
}

/**
 * Full HTML of one Dog_Page.
 * @param {{ dog: object, config: object, content: object }} params
 * @returns {string}
 */
export function renderDogPage({ dog, config, content }) {
  const embedUrl = dogInstagramEmbedUrl(dog, config);
  // Google Form (new tab, dog name pre-filled) when configured; otherwise the mailto fallback.
  const formLink = buildMoreInfoFormLink(config.moreInfoForm, dog.name);
  const more = formLink ?? buildMoreInfoLink(config.contact.email, dog.name);
  const media = [renderDogPhotos(dog), renderDogVideos(dog)].filter(Boolean).join('\n');
  const main = [
    '<section class="band dark" aria-labelledby="dog-name"><div class="wrap">',
    '<article class="dog">',
    `<div class="dog-media">\n${media}\n</div>`,
    '<div class="dog-info">',
    `<h1 id="dog-name" class="dog-name">${escapeHtml(dog.name)}</h1>`,
    `<p class="since">En el refugio desde ${escapeHtml(dog.arrivalYear)}</p>`,
    renderFacts(dog),
    `<p class="desc">${escapeHtml(dog.description)}</p>`,
    '<div class="actions">',
    `<a class="btn btn-line" href="${escapeHtml(more)}"${formLink ? EXTERNAL_LINK_ATTRS : ''}>${escapeHtml(moreInfoLabel(dog.sex, dog.name))}</a>`,
    `<a class="btn btn-solid" href="${escapeHtml(config.forms.adoption)}"${EXTERNAL_LINK_ATTRS}>Quiero adoptar</a>`,
    '</div>',
    `<a class="back-link" href="${ROOT}perros.html">Volver a ${escapeHtml(config.navLabels.dogs)}</a>`,
    '</div>',
    '</article>',
    embedUrl ? renderInstagram(dog, embedUrl) : '',
    '</div></section>',
  ]
    .filter(Boolean)
    .join('\n');
  return renderLayout({
    title: dog.name,
    currentSection: 'perros',
    rootPrefix: ROOT,
    config,
    content,
    frameOrigins: embedUrl ? [FRAME_ORIGINS.instagram] : [],
    main,
  });
}

/**
 * Renders every Dog_Page (Requirement 15.1).
 * @param {{ dogs: object[], config: object, content: object }} params
 * @returns {Record<string, string>} `dogs/{slug}.html` → HTML
 */
export function renderDogPages({ dogs, config, content }) {
  const pages = {};
  for (const dog of Array.isArray(dogs) ? dogs : []) {
    pages[`dogs/${dog.slug}.html`] = renderDogPage({ dog, config, content });
  }
  return pages;
}
