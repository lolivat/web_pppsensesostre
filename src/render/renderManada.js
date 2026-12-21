// Who_We_Are page renderer: manada.html (design component 12, Requirements 8.1 to 8.12, 9.5, 9.6, 20.22).
// Pure function returning an HTML string. Every Content_Config and Placeholder_Config value is escaped and
// passed through verbatim; links whose value is still a placeholder are hidden (owner decision D5).

import { escapeHtml } from './escape.js';
import { EXTERNAL_LINK_ATTRS, FRAME_ORIGINS, icon, renderLayout } from './layout.js';
import { t, tList } from './text.js';
import { renderPhotoImg } from './renderSections.js';
import { isPlaceholder } from '../domain/placeholder.js';

/** Alternative text of a Volunteer_Photo whose Volunteer_Caption is empty (Requirement 8.11). */
export const DEFAULT_VOLUNTEER_ALT = 'Voluntaria o voluntario de PPP Sense Sostre';
export const INSTAGRAM_BUTTON_TEXT = 'Conoce nuestro día a día';
export const INSTAGRAM_FEED_TITLE = 'Instagram de PPP Sense Sostre';
const VOLUNTEER_SIZES = '(min-width: 768px) 25vw, 50vw';

const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com']);
const INSTAGRAM_PROFILE_PATH = /^\/([A-Za-z0-9._]{1,30})\/?$/;
// First path segments that are Instagram pages, not profiles.
const RESERVED_SEGMENTS = new Set(['p', 'reel', 'reels', 'tv', 'explore', 'accounts', 'stories', 'direct']);

/**
 * Embed URL of the Instagram profile feed: accepts https://(www.)instagram.com/<username>[/][?query]
 * and returns { valid: true, embedUrl: 'https://www.instagram.com/<username>/embed' }, else { valid: false }.
 * The embed URL is rebuilt from the validated username, so no other part of the input reaches the iframe.
 * @param {unknown} value
 */
export function parseInstagramProfileUrl(value) {
  if (typeof value !== 'string') return { valid: false };
  let url;
  try {
    url = new URL(value);
  } catch {
    return { valid: false };
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return { valid: false };
  if (!INSTAGRAM_HOSTS.has(url.hostname) || url.port !== '' || url.hash !== '') return { valid: false };
  const match = INSTAGRAM_PROFILE_PATH.exec(url.pathname);
  if (!match || RESERVED_SEGMENTS.has(match[1].toLowerCase())) return { valid: false };
  return { valid: true, embedUrl: `https://www.instagram.com/${match[1]}/embed` };
}

const kicker = (n, label) => `<p class="kicker"><b>${String(n).padStart(2, '0')}</b> ${label}</p>`;

/** One grid item: <figure> with <img> and, for a non-empty Volunteer_Caption, <figcaption> (Req 8.8, 8.11). */
export function renderVolunteerFigure(photo) {
  const caption = typeof photo.caption === 'string' ? photo.caption.trim() : '';
  const img = renderPhotoImg(photo, { alt: caption !== '' ? caption : DEFAULT_VOLUNTEER_ALT, sizes: VOLUNTEER_SIZES });
  const figcaption = caption !== '' ? `<figcaption>${escapeHtml(caption)}</figcaption>` : '';
  return `<li><figure>${img}${figcaption}</figure></li>`;
}

/** Volunteer grid, or '' when there are no Volunteer_Photos (Requirement 8.12). */
export function renderVolunteerGrid(volunteerPhotos) {
  const photos = Array.isArray(volunteerPhotos) ? volunteerPhotos : [];
  if (photos.length === 0) return '';
  return `<ul class="volunteer-grid">${photos.map(renderVolunteerFigure).join('\n')}</ul>`;
}

/**
 * manada.html ("Las personas").
 * @param {{ config: object, content: object, volunteerPhotos?: object[] }} params
 * @returns {string}
 */
export function renderManadaPage({ config, content, volunteerPhotos = [] }) {
  const title = config.navLabels.whoWeAre;
  const instagramUrl = escapeHtml(config.instagram.url);
  const tiktokUrl = escapeHtml(config.tiktok.url);
  const feed = config.instagram.embedsEnabled === true ? parseInstagramProfileUrl(config.instagram.url) : { valid: false };
  const requirements = tList(content, 'manada.teUnes.requirements').map((item) => `<li>${item}</li>`);

  const feedHtml = feed.valid
    ? '<div class="instagram-embed">' +
      `<iframe class="instagram-frame" src="${escapeHtml(feed.embedUrl)}" title="${INSTAGRAM_FEED_TITLE}" ` +
      'sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="no-referrer" loading="lazy"></iframe></div>'
    : '';

  const main = [
    '<section class="band dark" aria-labelledby="t-manada"><div class="wrap">',
    kicker(0, 'Quiénes somos'),
    `<h1 id="t-manada" class="big">${escapeHtml(title)}</h1>`,
    renderVolunteerGrid(volunteerPhotos),
    '</div></section>',
    '<section class="band light" aria-labelledby="t-que-hacemos"><div class="wrap">',
    kicker(1, 'Nuestro trabajo'),
    '<h2 id="t-que-hacemos" class="big">Qué hacemos</h2>',
    `<div class="prose"><p>${t(content, 'manada.queHacemos')}</p></div>`,
    '</div></section>',
    '<section class="band dark" aria-labelledby="t-te-unes"><div class="wrap">',
    kicker(2, 'Voluntariado'),
    '<h2 id="t-te-unes" class="big">¿Te unes?</h2>',
    `<div class="prose"><p>${t(content, 'manada.teUnes.intro')}</p>`,
    `<ul class="req-list">${requirements.join('')}</ul></div>`,
    '</div></section>',
    '<section class="band light" aria-labelledby="t-sigues"><div class="wrap">',
    kicker(3, 'Da el paso'),
    '<h2 id="t-sigues" class="big">¿Sigues interesado?</h2>',
    `<div class="prose"><p>${t(content, 'manada.siguesInteresado.text')}</p></div>`,
    '<div class="actions">',
    `<a class="btn btn-solid" href="${escapeHtml(config.forms.volunteer)}"${EXTERNAL_LINK_ATTRS}>` +
      `${t(content, 'manada.siguesInteresado.button')}</a>`,
    '</div>',
    '</div></section>',
    '<section class="band dark" aria-labelledby="t-dia-a-dia"><div class="wrap">',
    kicker(4, 'Redes sociales'),
    '<h2 id="t-dia-a-dia" class="big">Síguenos</h2>',
    '<div class="actions">',
    isPlaceholder(config.instagram.url)
      ? ''
      : `<a class="btn btn-solid" href="${instagramUrl}"${EXTERNAL_LINK_ATTRS}>${icon('instagram')}${INSTAGRAM_BUTTON_TEXT}</a>`,
    isPlaceholder(config.tiktok.url) ? '' : `<a class="btn btn-line" href="${tiktokUrl}"${EXTERNAL_LINK_ATTRS}>${icon('tiktok')}TikTok</a>`,
    '</div>',
    feedHtml,
    '</div></section>',
  ]
    .filter((part) => part !== '')
    .join('\n');

  const frameOrigins = feed.valid ? [FRAME_ORIGINS.instagram] : [];
  return renderLayout({ title, currentSection: 'manada', rootPrefix: '', config, content, frameOrigins, main });
}
