// FAQ_Page renderer: faq.html (design component 12, Requirement 25).
// One native <details class="faq-item"> per FAQ_Entry in configuration order, without the `open`
// attribute so every entry starts collapsed (Requirement 25.3). <details>/<summary> give keyboard
// operation and the expanded state without script (Requirement 10.5). Questions, answers and link labels
// are escaped (Requirement 20.22); link URLs are https, checked by assertConfigUrls at config load
// (Requirement 20.23), and still escaped here.

import { escapeHtml } from './escape.js';
import { EXTERNAL_LINK_ATTRS, renderLayout } from './layout.js';
import { listLength, resolveTextKey, t } from './text.js';

export const FAQ_TITLE = 'Preguntas frecuentes';

/** Splits already escaped answer text into <p> elements on blank lines. */
function renderParagraphs(escapedText) {
  return escapedText
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== '')
    .map((paragraph) => `<p>${paragraph}</p>`)
    .join('');
}

function renderLinks(links) {
  if (!Array.isArray(links) || links.length === 0) return '';
  const items = links.map(
    (link) => `<li><a href="${escapeHtml(link.url)}"${EXTERNAL_LINK_ATTRS}>${escapeHtml(link.label)}</a></li>`,
  );
  return `<ul class="faq-links">${items.join('')}</ul>`;
}

function renderEntry(content, i) {
  const question = t(content, `faq[${i}].question`);
  const answer = renderParagraphs(t(content, `faq[${i}].answer`));
  const links = renderLinks(resolveTextKey(content, `faq[${i}].links`));
  return `<details class="faq-item"><summary>${question}</summary><div class="faq-answer">${answer}${links}</div></details>`;
}

/**
 * faq.html: heading and the FAQ_Entries as collapsed <details> elements (Requirements 25.1 to 25.3, 25.6).
 * @param {{ config: object, content: object }} params
 * @returns {string}
 */
export function renderFaqPage({ config, content }) {
  const count = listLength(content, 'faq');
  const entries = Array.from({ length: count }, (_, i) => renderEntry(content, i));
  const main = [
    '<section class="band light" aria-labelledby="t-faq"><div class="wrap">',
    '<p class="kicker"><b>00</b> Dudas sobre los PPP</p>',
    `<h1 id="t-faq" class="big">${FAQ_TITLE}</h1>`,
    `<div class="faq">\n${entries.join('\n')}\n</div>`,
    '</div></section>',
  ].join('\n');
  return renderLayout({ title: FAQ_TITLE, currentSection: 'faq', rootPrefix: '', config, content, frameOrigins: [], main });
}
