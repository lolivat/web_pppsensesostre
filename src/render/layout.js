// Shared page shell (design component 12): <html lang="es">, CSP meta, header, <main> and footer.
// Requirements 9.1, 9.3, 9.4, 10.1, 10.2, 12.1, 12.2, 12.3, 12.4, 12.7, 12.9, 12.10, 18.1 to 18.8,
// 20.2, 20.4, 20.11.
//
// Decision (Requirement 18.6 to 18.8): the header shows compact Instagram and TikTok icon buttons
// (inline SVG, accessible name in aria-label), the footer shows the same two links as buttons with the
// visible labels "Instagram" and "TikTok". No inline <script>, <style> or style="" is generated.

import { escapeHtml } from './escape.js';
import { t } from './text.js';
import { isPlaceholder } from '../domain/placeholder.js';

/** Attributes of every link that opens a new tab or leaves the site (Requirement 20.4). */
export const EXTERNAL_LINK_ATTRS = ' target="_blank" rel="noopener noreferrer"';

/** Frame origins a page may embed. frame-src lists exactly the origins of the embeds on the page. */
export const FRAME_ORIGINS = Object.freeze({
  instagram: 'https://www.instagram.com',
  // Google Forms is no longer embedded (privacy fix): adopta.html links to the form instead.
});

const ALLOWED_FRAME_ORIGINS = Object.values(FRAME_ORIGINS);

/** Navigation_Bar items in order (Requirement 12.1; owner 2026-12: dogs before people); labels come from navLabels. */
export const NAV_ITEMS = Object.freeze([
  Object.freeze({ section: 'perros', href: 'perros.html', labelKey: 'dogs' }),
  Object.freeze({ section: 'manada', href: 'manada.html', labelKey: 'whoWeAre' }),
  Object.freeze({ section: 'adopta', href: 'adopta.html', labelKey: 'adoption' }),
  Object.freeze({ section: 'ayuda', href: 'ayuda.html', labelKey: 'help' }),
  Object.freeze({ section: 'faq', href: 'faq.html', labelKey: 'faq' }),
]);

export const MAIN_BRAND = 'PPP Sense Sostre';
export const SECONDARY_BRAND = 'Animals Sense Sostre';

/**
 * Content-Security-Policy for one page (Requirement 20.11).
 * @param {string[]} [frameOrigins] Origins of the iframes rendered on the page (subset of FRAME_ORIGINS).
 * @returns {string}
 */
export function buildCsp(frameOrigins = []) {
  const origins = [...new Set(frameOrigins)];
  for (const origin of origins) {
    if (!ALLOWED_FRAME_ORIGINS.includes(origin)) {
      throw new Error(`buildCsp: frame origin not allowed: ${origin}`);
    }
  }
  const frameSrc = origins.length > 0 ? origins.join(' ') : "'none'";
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    "media-src 'self'",
    "font-src 'self'",
    "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    `frame-src ${frameSrc}`,
  ].join('; ');
}

// Inline SVG icons in the Monochrome_Palette (currentColor), hidden from assistive technologies.
const ICONS = Object.freeze({
  mail:
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
    '<rect x="3" y="5" width="18" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/>' +
    '<path d="M3.5 6l8.5 7 8.5-7" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  instagram:
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
    '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/>' +
    '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/>' +
    '<circle cx="17.3" cy="6.7" r="1.3" fill="currentColor"/></svg>',
  tiktok:
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
    '<path d="M14 3v11.5a3.6 3.6 0 1 1-3.6-3.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' +
    '<path d="M14 3.2c.6 2.6 2.6 4.6 5.4 4.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
});

/** Inline SVG icon markup (static, no data). */
export function icon(name) {
  return ICONS[name] ?? '';
}

/** mailto link to the Contact_Email, percent-encoded like every mailto value (Requirement 20.3). */
export function contactMailto(email) {
  return `mailto:${encodeURIComponent(String(email))}`;
}

function renderNav(config, currentSection, rootPrefix) {
  const items = NAV_ITEMS.map((item) => {
    const current = item.section === currentSection ? ' aria-current="page"' : '';
    const label = escapeHtml(config.navLabels[item.labelKey]);
    return `<li><a href="${escapeHtml(rootPrefix + item.href)}"${current}>${label}</a></li>`;
  });
  return `<nav id="site-nav" class="site-nav" aria-label="Principal"><ul>${items.join('')}</ul></nav>`;
}

function renderHeader({ config, currentSection, rootPrefix }) {
  const email = config.contact.email;
  const instagram = escapeHtml(config.instagram.url);
  const tiktok = escapeHtml(config.tiktok.url);
  return [
    '<header class="site-header">',
    '<div class="topbar dark"><div class="wrap">',
    `<span class="brand-2">${SECONDARY_BRAND}</span>`,
    '<div class="tools">',
    `<a class="contact-btn" href="${escapeHtml(contactMailto(email))}">${icon('mail')}Contacto</a>`,
    isPlaceholder(config.instagram.url)
      ? ''
      : `<a class="icon-btn" href="${instagram}"${EXTERNAL_LINK_ATTRS} aria-label="Instagram (se abre en una pestaña nueva)" title="Instagram">${icon('instagram')}</a>`,
    isPlaceholder(config.tiktok.url)
      ? ''
      : `<a class="icon-btn" href="${tiktok}"${EXTERNAL_LINK_ATTRS} aria-label="TikTok (se abre en una pestaña nueva)" title="TikTok">${icon('tiktok')}</a>`,
    '</div>',
    '</div></div>',
    '<div class="mainbar light"><div class="wrap">',
    `<a class="brand" href="${escapeHtml(rootPrefix)}index.html">` +
      `<img src="${escapeHtml(rootPrefix + config.logoPath)}" alt="" width="46" height="46">` +
      `<span class="brand-name">${MAIN_BRAND}</span></a>`,
    // Hidden until app.js runs, so without JavaScript the nav simply stays visible.
    '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" hidden>Menú</button>',
    renderNav(config, currentSection, rootPrefix),
    '</div></div>',
    '</header>',
  ].join('\n');
}

function renderFooter({ config, content }) {
  const email = config.contact.email;
  const instagram = escapeHtml(config.instagram.url);
  const tiktok = escapeHtml(config.tiktok.url);
  return [
    '<footer class="site-footer band dark"><div class="wrap">',
    '<div>',
    `<p class="footer-brand big">${MAIN_BRAND}</p>`,
    `<p>Un proyecto de ${SECONDARY_BRAND}</p>`,
    `<p>${t(content, 'footer.text')}</p>`,
    `<p><a href="${escapeHtml(contactMailto(email))}">${escapeHtml(email)}</a></p>`,
    '</div>',
    '<div class="social">',
    isPlaceholder(config.instagram.url) ? '' : `<a class="btn btn-line" href="${instagram}"${EXTERNAL_LINK_ATTRS}>${icon('instagram')}Instagram</a>`,
    isPlaceholder(config.tiktok.url) ? '' : `<a class="btn btn-line" href="${tiktok}"${EXTERNAL_LINK_ATTRS}>${icon('tiktok')}TikTok</a>`,
    '</div>',
    '</div></footer>',
  ].join('\n');
}

/**
 * Full HTML document of one page.
 *
 * @param {object} params
 * @param {string} params.title Page title (plain text, escaped here).
 * @param {'manada'|'perros'|'adopta'|'ayuda'|'faq'|null} params.currentSection Nav link marked with
 *        aria-current="page"; `null` on the Front_Page, `'perros'` on Dog_Pages.
 * @param {string} [params.rootPrefix] `''` for top-level pages, `'../'` for `dogs/` pages.
 * @param {object} params.config Placeholder_Config.
 * @param {object} params.content Content_Config.
 * @param {string[]} [params.frameOrigins] Origins of the iframes rendered in `main`.
 * @param {string} params.main Already escaped HTML of the <main> element content.
 * @returns {string}
 */
export function renderLayout({ title, currentSection = null, rootPrefix = '', config, content, frameOrigins = [], main }) {
  if (rootPrefix !== '' && rootPrefix !== '../') {
    throw new Error("renderLayout: rootPrefix must be '' or '../'");
  }
  const pageTitle = title ? `${escapeHtml(title)} · ${MAIN_BRAND}` : MAIN_BRAND;
  return [
    '<!DOCTYPE html>',
    '<html lang="es">',
    '<head>',
    '<meta charset="utf-8">',
    // buildCsp emits only fixed directives and allowlisted origins (no '"', '<' or '&'), so the value is
    // written as is to keep the single quotes of 'self' and 'none' readable in the HTML source.
    `<meta http-equiv="Content-Security-Policy" content="${buildCsp(frameOrigins)}">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${pageTitle}</title>`,
    `<link rel="stylesheet" href="${escapeHtml(rootPrefix)}styles.css">`,
    `<script type="module" src="${escapeHtml(rootPrefix)}app.js"></script>`,
    '</head>',
    '<body>',
    '<a class="skip" href="#contenido">Saltar al contenido</a>',
    renderHeader({ config, currentSection, rootPrefix }),
    `<main id="contenido">\n${main}\n</main>`,
    renderFooter({ config, content }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
