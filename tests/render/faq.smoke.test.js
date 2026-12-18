// Smoke test for the FAQ_Page renderer with the real config and a small hand-made entry list.
// Detailed rendering tests for this page live in task 8.16.
import { describe, expect, it } from 'vitest';
import { loadContentConfig } from '../../src/config/content.js';
import { loadPlaceholderConfig } from '../../src/config/placeholders.js';
import { FAQ_TITLE, renderFaqPage } from '../../src/render/renderFaq.js';

const content = await loadContentConfig();
const config = await loadPlaceholderConfig({ content });

describe('renderFaqPage', () => {
  it('renders every configured FAQ_Entry collapsed, in order, with the shared layout', () => {
    const html = renderFaqPage({ config, content });
    expect(html).toContain('<html lang="es">');
    expect(html).toContain(`<h1 id="t-faq" class="big">${FAQ_TITLE}</h1>`);
    expect(html).toMatch(/<a href="faq\.html" aria-current="page">/);
    const details = html.match(/<details[^>]*>/g);
    expect(details).toHaveLength(content.faq.length);
    for (const tag of details) expect(tag).toBe('<details class="faq-item">');
    const summaries = [...html.matchAll(/<summary>([^<]*)<\/summary>/g)].map((m) => m[1]);
    expect(summaries).toEqual(content.faq.map((entry) => entry.question.text));
    expect(html).not.toContain('borrador');
  });

  it('escapes question, answer and link label, splits paragraphs and opens links in a new tab', () => {
    const custom = {
      ...content,
      faq: [
        {
          question: { text: '¿<b>PPP</b>?', status: 'borrador' },
          answer: { text: 'Uno & dos.\n\n<script>x</script>', status: 'revisado' },
          links: [{ label: 'BOE "ley"', url: 'https://www.boe.es/?a=1&b=2' }],
        },
      ],
    };
    const html = renderFaqPage({ config, content: custom });
    expect(html).toContain('<summary>¿&lt;b&gt;PPP&lt;/b&gt;?</summary>');
    expect(html).toContain('<div class="faq-answer"><p>Uno &amp; dos.</p><p>&lt;script&gt;x&lt;/script&gt;</p>');
    expect(html).toContain(
      '<a href="https://www.boe.es/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">BOE &quot;ley&quot;</a>',
    );
    expect(html).not.toContain('<script>x');
  });
});
