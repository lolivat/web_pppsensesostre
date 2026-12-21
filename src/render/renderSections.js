// Section page renderers: perros.html, adopta.html and ayuda.html (design component 12).
// The Front_Page, manada.html and faq.html have their own renderers (tasks 8.11, 8.13 and 8.15).
// Pure functions returning HTML strings. Every Data_Sheet, Placeholder_Config and Content_Config value is
// escaped. Links and payment rows whose config value is still a placeholder are hidden (owner decision D5).

import { ConfigError } from '../errors.js';
import { buildAdoptionContactLink, buildFosterContactLink } from '../domain/contactLinks.js';
import { buildFilterOptions } from '../domain/filterOptions.js';
import { isAllowedHttpsUrl, isInternalPageLink } from '../security/urlPolicy.js';
import { isPlaceholder } from '../domain/placeholder.js';
import { escapeHtml } from './escape.js';
import { EXTERNAL_LINK_ATTRS, renderLayout } from './layout.js';
import { listLength, t, tList } from './text.js';

export const PLACEHOLDER_DOG_IMAGE = Object.freeze({ path: 'assets/placeholder-dog.svg', width: 400, height: 500 });
export const NO_RESULTS_TEXT = 'No hemos encontrado perros con estos filtros.';
export const ADOPTION_FORM_TITLE = 'Formulario de adopción';
const CARD_SIZES = '(min-width: 768px) 33vw, 50vw';
const SEX_LABELS = Object.freeze({ macho: 'Macho', hembra: 'Hembra' });

const kicker = (n, label) => `<p class="kicker"><b>${String(n).padStart(2, '0')}</b> ${label}</p>`;

/** "8 años" / "1 año". */
export function formatAge(age) {
  return age === 1 ? '1 año' : `${age} años`;
}

const hasAge = (dog) => Number.isInteger(dog.age) && dog.age >= 0;

/**
 * <img> of a Photo with srcset, width and height (Requirement 19.4). Paths are relative to dist/.
 * @param {{ path: string, width: number, height: number, variants?: { width: number, path: string }[] }} photo
 * @param {{ alt: string, className?: string, rootPrefix?: string, sizes?: string, lazy?: boolean }} options
 *        `alt` is plain text, escaped here.
 */
export function renderPhotoImg(photo, { alt, className = '', rootPrefix = '', sizes, lazy = true }) {
  const variants = Array.isArray(photo.variants) ? photo.variants : [];
  const attrs = [];
  if (className) attrs.push(`class="${escapeHtml(className)}"`);
  attrs.push(`src="${escapeHtml(rootPrefix + photo.path)}"`);
  if (variants.length > 0) {
    const srcset = variants.map((v) => `${rootPrefix}${v.path} ${v.width}w`).join(', ');
    attrs.push(`srcset="${escapeHtml(srcset)}"`);
    if (sizes) attrs.push(`sizes="${escapeHtml(sizes)}"`);
  }
  attrs.push(`width="${escapeHtml(photo.width)}"`, `height="${escapeHtml(photo.height)}"`);
  if (lazy) attrs.push('loading="lazy"');
  attrs.push(`alt="${escapeHtml(alt)}"`);
  return `<img ${attrs.join(' ')}>`;
}

// ---------------------------------------------------------------------------------------------------
// perros.html
// ---------------------------------------------------------------------------------------------------

function renderSelect(id, name, label, options) {
  const opts = [
    '<option value="">Todos</option>',
    ...options.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`),
  ];
  return (
    `<div class="filter-field"><label for="${id}">${label}</label>` +
    `<select id="${id}" name="${name}">${opts.join('')}</select></div>`
  );
}

/** Filter_Panel with sex, size and the four year-based Time_Ranges (Requirements 6.1, 6.2, 6.4). */
export function renderFilterPanel(dogs) {
  const options = buildFilterOptions(dogs);
  return [
    '<form class="filter-panel" id="filter-panel" aria-label="Filtrar perros">',
    renderSelect('filter-sex', 'sex', 'Sexo', options.sex.map((v) => ({ value: v, label: SEX_LABELS[v] ?? v }))),
    renderSelect('filter-size', 'size', 'Tamaño', options.size.map((v) => ({ value: v, label: v }))),
    renderSelect('filter-time-range', 'timeRange', 'Tiempo en el refugio', options.timeRange),
    '<div class="filter-actions"><button class="btn btn-line btn-small" type="reset">Quitar filtros</button></div>',
    '</form>',
  ].join('\n');
}

/** One Dog_Card (Requirements 5.1 to 5.3, 5.6, 4.5, 10.4). */
export function renderDogCard(dog, { rootPrefix = '' } = {}) {
  const first = Array.isArray(dog.photos) && dog.photos.length > 0 ? dog.photos[0] : null;
  const img = first
    ? renderPhotoImg(first, { alt: `Foto de ${dog.name}`, className: 'card-photo', rootPrefix, sizes: CARD_SIZES })
    : renderPhotoImg(PLACEHOLDER_DOG_IMAGE, { alt: `${dog.name}: foto no disponible`, className: 'card-photo', rootPrefix });
  const details = hasAge(dog) ? `<span class="card-details">${escapeHtml(formatAge(dog.age))}</span>` : '';
  return (
    `<li class="card dog-card" data-sex="${escapeHtml(dog.sex)}" data-size="${escapeHtml(dog.size)}" ` +
    `data-time-range="${escapeHtml(dog.timeRange)}">` +
    `<a href="${escapeHtml(`${rootPrefix}dogs/${dog.slug}.html`)}">${img}` +
    `<span class="card-name">${escapeHtml(dog.name)}</span>${details}</a></li>`
  );
}

/**
 * perros.html ("Nuestros peludos"): Filter_Panel, hidden "no dogs found" message and one Dog_Card per dog.
 * @param {{ dogs: object[], config: object, content: object }} params
 */
export function renderCatalogPage({ dogs, config, content }) {
  const list = Array.isArray(dogs) ? dogs : [];
  const title = config.navLabels.dogs;
  const noResultsHidden = list.length > 0 ? ' hidden' : '';
  const main = [
    '<section class="band dark" aria-labelledby="t-perros"><div class="wrap">',
    kicker(0, 'Perros en adopción'),
    `<h1 id="t-perros" class="big">${escapeHtml(title)}</h1>`,
    '</div></section>',
    '<section class="band light" aria-label="Catálogo de perros"><div class="wrap">',
    kicker(1, 'Encuentra a tu peludo'),
    renderFilterPanel(list),
    `<p class="no-results" id="no-results" role="status"${noResultsHidden}>${NO_RESULTS_TEXT}</p>`,
    `<ul class="grid dog-grid" id="dog-grid">${list.map((dog) => renderDogCard(dog)).join('\n')}</ul>`,
    '</div></section>',
  ].join('\n');
  return renderLayout({ title, currentSection: 'perros', config, content, main });
}

// ---------------------------------------------------------------------------------------------------
// adopta.html
// ---------------------------------------------------------------------------------------------------

/**
 * adopta.html: ordered steps, "Quiero adoptar" link to the Google Form (new tab, no iframe)
 * and adoption contact mailto (Requirements 13.1 to 13.7, 20.18).
 * @param {{ config: object, content: object }} params
 */
export function renderAdoptionPage({ config, content }) {
  const title = config.navLabels.adoption;
  const formUrl = config.forms.adoption;
  const stepCount = listLength(content, 'adoptionSteps');
  const steps = Array.from(
    { length: stepCount },
    (_, i) =>
      `<li><h2>${t(content, `adoptionSteps[${i}].title`)}</h2><p>${t(content, `adoptionSteps[${i}].description`)}</p></li>`,
  );
  const main = [
    '<section class="band dark" aria-labelledby="t-adopta"><div class="wrap">',
    kicker(0, 'Cómo adoptar'),
    `<h1 id="t-adopta" class="big">${escapeHtml(title)}</h1>`,
    `<ol class="steps">${steps.join('\n')}</ol>`,
    '</div></section>',
    '<section class="band light" aria-labelledby="t-formulario"><div class="wrap">',
    kicker(1, 'Formulario'),
    `<h2 id="t-formulario" class="big">Solicitud de adopción</h2>`,
    '<p>El formulario de adopción se abre en una pestaña nueva (Google Forms).</p>',
    '<div class="actions">',
    `<a class="btn btn-solid" href="${escapeHtml(formUrl)}"${EXTERNAL_LINK_ATTRS}>Quiero adoptar</a>`,
    `<a class="btn btn-line" href="${escapeHtml(buildAdoptionContactLink(config.contact.adoption))}">Escríbenos sobre la adopción</a>`,
    '</div>',
    '</div></section>',
  ].join('\n');
  // No iframe: embedding Google Forms would load Google cookies without consent (privacy fix).
  return renderLayout({ title, currentSection: 'adopta', config, content, frameOrigins: [], main });
}

// ---------------------------------------------------------------------------------------------------
// ayuda.html
// ---------------------------------------------------------------------------------------------------

/** Reads a dot path such as "forms.volunteer" from the Placeholder_Config. */
function configValue(config, path) {
  let current = config;
  for (const part of String(path).split('.')) {
    if (current === null || typeof current !== 'object' || !Object.hasOwn(current, part)) return undefined;
    current = current[part];
  }
  return current;
}

function linkLabel(link, content) {
  return Object.hasOwn(link, 'labelKey') ? t(content, link.labelKey) : escapeHtml(link.label);
}

/**
 * One Help_Block link: Internal_Page_Links open in the same tab; external https links open in a new tab
 * with rel="noopener noreferrer" (Requirement 14.26).
 */
function renderHelpLink(link, { config, content, field, className = 'btn btn-solid' }) {
  const label = linkLabel(link, content);
  if (Object.hasOwn(link, 'page')) {
    if (!isInternalPageLink(link.page)) throw new ConfigError(`Invalid internal link in field ${field}.page`);
    return `<a class="${className}" href="${escapeHtml(link.page)}">${label}</a>`;
  }
  const url = Object.hasOwn(link, 'urlFrom') ? configValue(config, link.urlFrom) : link.url;
  if (!isAllowedHttpsUrl(url)) throw new ConfigError(`Invalid URL in field ${field}.url`);
  return `<a class="${className}" href="${escapeHtml(url)}"${EXTERNAL_LINK_ATTRS}>${label}</a>`;
}

function linkUrl(link, config) {
  if (Object.hasOwn(link, 'page')) return link.page;
  return Object.hasOwn(link, 'urlFrom') ? configValue(config, link.urlFrom) : link.url;
}

/** Links whose URL is still a placeholder are hidden (owner decision D5). */
function visibleLinks(block, config) {
  return (Array.isArray(block.links) ? block.links : [])
    .map((link, j) => ({ link, j }))
    .filter(({ link }) => Object.hasOwn(link, 'page') || !isPlaceholder(linkUrl(link, config)));
}

function renderLinks(block, ctx, index, extra = []) {
  const links = visibleLinks(block, ctx.config).map(({ link, j }) =>
    renderHelpLink(link, { ...ctx, field: `helpBlocks[${index}].links[${j}]` }),
  );
  const all = [...extra, ...links];
  return all.length > 0 ? `<div class="help-links">${all.join('')}</div>` : '';
}

function copyRow(label, value, id, copyLabel) {
  return (
    `<div><dt>${label}</dt><dd><span class="copy-value" id="${id}">${escapeHtml(value)}</span>` +
    `<button class="copy-btn" type="button" data-copy-target="${id}" aria-label="${copyLabel}">Copiar</button>` +
    '<span class="copy-status" aria-live="polite"></span></dd></div>'
  );
}

const plainRow = (label, value) => `<div><dt>${label}</dt><dd><span class="copy-value">${escapeHtml(value)}</span></dd></div>`;

function renderSubBlock(sub, { config, content, ids }) {
  const head = `<h3>${t(content, sub.titleKey)}</h3><p>${t(content, sub.textKey)}</p>`;
  switch (sub.type) {
    case 'bizum': {
      const bizum = config.donations.bizum;
      const id = ids.next('bizum-identifier');
      if (isPlaceholder(bizum.identifier)) return '';
      const hasUrl = !isPlaceholder(bizum.url);
      const donate = hasUrl
        ? `<div class="help-links"><a class="btn btn-solid" href="${escapeHtml(bizum.url)}"${EXTERNAL_LINK_ATTRS}>Donar por Bizum</a></div>`
        : '';
      return (
        `<section class="help-sub help-bizum">${head}<dl class="pay-data">` +
        copyRow('Bizum', bizum.identifier, id, 'Copiar el número de Bizum') +
        plainRow('Concepto', bizum.concept) +
        `</dl>${donate}</section>`
      );
    }
    case 'bank': {
      const bank = config.donations.bank;
      if (isPlaceholder(bank.iban) || isPlaceholder(bank.beneficiary)) return '';
      const id = ids.next('bank-iban');
      return (
        `<section class="help-sub help-bank">${head}<dl class="pay-data">` +
        copyRow('IBAN', bank.iban, id, 'Copiar el IBAN') +
        plainRow('Beneficiario', bank.beneficiary) +
        plainRow('Concepto', bank.concept) +
        '</dl></section>'
      );
    }
    case 'material': {
      const items = tList(content, sub.itemsKey).map((item) => `<li>${item}</li>`);
      return `<section class="help-sub help-material">${head}<ul class="material-list">${items.join('')}</ul></section>`;
    }
    default:
      throw new ConfigError(`Unknown help sub-block type: ${String(sub.type)}`);
  }
}

/** Merch boxes, in display order (owner request 2026-12): image placeholder and plural title per config label. */
export const MERCH_CARDS = Object.freeze([
  Object.freeze({ label: 'Sudadera', title: 'Sudaderas', image: 'assets/placeholder-merch-sudadera.svg' }),
  Object.freeze({ label: 'Calendario', title: 'Calendarios', image: 'assets/placeholder-merch-calendario.svg' }),
  Object.freeze({ label: 'Tote bag', title: 'Tote bags', image: 'assets/placeholder-merch-tote.svg' }),
]);
const MERCH_IMAGE_SIZE = Object.freeze({ width: 400, height: 400 });

/** Visible summary of an accordion item: "**Title**: brief sentence" (summary optional). */
function renderHelpSummary(block, content) {
  const title = `<strong>${t(content, block.titleKey)}</strong>`;
  const summary = typeof block.summaryKey === 'string' ? `: ${t(content, block.summaryKey)}` : '';
  return `<summary><span class="help-summary">${title}${summary}</span></summary>`;
}

/**
 * One Help_Block as an accordion item with the FAQ markup (native <details>, collapsed by default):
 * the summary shows the bold title and a brief sentence, the "+" reveals the full text and actions.
 */
function renderHelpBlock(block, index, ctx) {
  const { content, config } = ctx;
  const text = `<p>${t(content, block.textKey)}</p>`;
  let body;
  switch (block.type) {
    case 'acoge': {
      const mail = `<a class="btn btn-line" href="${escapeHtml(buildFosterContactLink(config.contact.email))}">Escríbenos</a>`;
      body = renderLinks(block, ctx, index, [mail]);
      break;
    }
    case 'donate':
      body = (Array.isArray(block.subBlocks) ? block.subBlocks : [])
        .map((sub) => renderSubBlock(sub, ctx))
        .filter((html) => html !== '')
        .join('\n');
      break;
    case 'links':
      body = renderLinks(block, ctx, index);
      if (body === '') return ''; // every link is still a placeholder: hide the block
      break;
    default:
      throw new ConfigError(`Unknown help block type in field helpBlocks[${index}].type`);
  }
  return (
    `<details class="faq-item help-item help-type-${block.type}" id="help-${index}">` +
    `${renderHelpSummary(block, content)}<div class="faq-answer">${text}\n${body}</div></details>`
  );
}

/**
 * Merchandising section at the bottom of ayuda.html: one box per product with a placeholder image and
 * title. The boxes always show; a "Comprar" link appears only once its URL is no longer a placeholder.
 */
function renderMerchSection(block, index, ctx, kickerNumber) {
  const { content, config } = ctx;
  const links = Array.isArray(block.links) ? block.links : [];
  const cards = MERCH_CARDS.map((card) => {
    const j = links.findIndex((link) => link.label === card.label);
    const link = j >= 0 ? links[j] : null;
    const buy =
      link && !isPlaceholder(link.url)
        ? `<div class="help-links">${renderHelpLink({ ...link, label: `Comprar ${card.title.toLowerCase()}` }, { config, content, field: `helpBlocks[${index}].links[${j}]` })}</div>`
        : '';
    const img = renderPhotoImg(
      { path: card.image, ...MERCH_IMAGE_SIZE },
      { alt: `${card.title} de PPP Sense Sostre (imagen provisional)`, className: 'merch-photo' },
    );
    return `<li class="merch-card">${img}<h3>${escapeHtml(card.title)}</h3>${buy}</li>`;
  });
  return [
    `<section class="band light help-merch" aria-labelledby="t-merch"><div class="wrap">`,
    kicker(kickerNumber, 'Merch'),
    `<h2 id="t-merch" class="big">${t(content, block.titleKey)}</h2>`,
    `<p>${t(content, block.textKey)}</p>`,
    `<ul class="merch-grid">${cards.join('')}</ul>`,
    '</div></section>',
  ].join('\n');
}

function idGenerator() {
  const used = new Map();
  return {
    next(base) {
      const n = (used.get(base) ?? 0) + 1;
      used.set(base, n);
      return n === 1 ? base : `${base}-${n}`;
    },
  };
}

/**
 * ayuda.html ("Ayúdanos"): the Help_Blocks as an accordion (FAQ markup) in the order of `helpBlocks`,
 * then the merch boxes (Requirements 14.1 to 14.30; owner request 2026-12).
 * @param {{ config: object, content: object }} params
 */
export function renderHelpPage({ config, content }) {
  const title = config.navLabels.help;
  const ctx = { config, content, ids: idGenerator() };
  const all = (Array.isArray(config.helpBlocks) ? config.helpBlocks : []).map((block, i) => ({ block, i }));
  const items = all
    .filter(({ block }) => block.type !== 'merch')
    .map(({ block, i }) => renderHelpBlock(block, i, ctx))
    .filter((html) => html !== '');
  const merch = all.find(({ block }) => block.type === 'merch');
  const main = [
    '<section class="band dark" aria-labelledby="t-ayuda"><div class="wrap">',
    kicker(0, 'Cómo ayudar'),
    `<h1 id="t-ayuda" class="big">${escapeHtml(title)}</h1>`,
    '</div></section>',
    '<section class="band light" aria-labelledby="t-formas"><div class="wrap">',
    kicker(1, 'Elige cómo'),
    '<h2 id="t-formas" class="big">Formas de ayudar</h2>',
    `<div class="faq help-accordion">\n${items.join('\n')}\n</div>`,
    '</div></section>',
    ...(merch ? [renderMerchSection(merch.block, merch.i, ctx, 2)] : []),
  ].join('\n');
  return renderLayout({ title, currentSection: 'ayuda', config, content, main });
}

/**
 * Renders the three section pages of this module.
 * @param {{ dogs: object[], config: object, content: object }} params
 * @returns {{ 'perros.html': string, 'adopta.html': string, 'ayuda.html': string }}
 */
export function renderSectionPages({ dogs, config, content }) {
  return {
    'perros.html': renderCatalogPage({ dogs, config, content }),
    'adopta.html': renderAdoptionPage({ config, content }),
    'ayuda.html': renderHelpPage({ config, content }),
  };
}
