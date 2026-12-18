// Smoke test for the Who_We_Are page renderer (manada.html) with the real configuration files.
// Detailed rendering properties and unit tests live in task 8.14.
import { describe, expect, it } from 'vitest';
import { loadContentConfig } from '../../src/config/content.js';
import { loadPlaceholderConfig } from '../../src/config/placeholders.js';
import { withExampleValues } from '../helpers/exampleConfig.js';
import { DEFAULT_VOLUNTEER_ALT, parseInstagramProfileUrl, renderManadaPage } from '../../src/render/renderManada.js';
import { t } from '../../src/render/text.js';

const content = await loadContentConfig();
const config = withExampleValues(await loadPlaceholderConfig({ content }));

const volunteer = (n, caption) => ({
  path: `images/voluntario-${n}-1600.jpg`,
  width: 1600,
  height: 1600,
  variants: [
    { width: 800, path: `images/voluntario-${n}-800.jpg` },
    { width: 1600, path: `images/voluntario-${n}-1600.jpg` },
  ],
  caption,
});

describe('renderManadaPage', () => {
  it('renders the blocks in order with the configured texts and links', () => {
    const html = renderManadaPage({ config, content, volunteerPhotos: [volunteer(1, 'Marta <3'), volunteer(2, '')] });
    const order = [
      'class="volunteer-grid"',
      t(content, 'manada.queHacemos'),
      t(content, 'manada.teUnes.intro'),
      t(content, 'manada.siguesInteresado.text'),
      'Conoce nuestro día a día</a>',
      'TikTok</a>',
    ].map((needle) => html.indexOf(needle, html.indexOf('<main')));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);

    expect(html).toContain('<figcaption>Marta &lt;3</figcaption>');
    expect(html).toContain('alt="Marta &lt;3"');
    expect(html).toContain(`alt="${DEFAULT_VOLUNTEER_ALT}"`);
    expect(html.match(/<figcaption>/g)).toHaveLength(1);
    expect(html).toContain('srcset="images/voluntario-1-800.jpg 800w, images/voluntario-1-1600.jpg 1600w"');

    const reqs = content.manada.teUnes.requirements.map((r) => r.text);
    const ul = /<ul class="req-list">(.*?)<\/ul>/.exec(html)[1];
    expect([...ul.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1])).toEqual(reqs);

    expect(html).toContain(`href="${config.forms.volunteer}" target="_blank" rel="noopener noreferrer"`);
    expect(html).toContain('aria-current="page"');
  });

  it('omits the grid without Volunteer_Photos and the feed while embeds are disabled', () => {
    const html = renderManadaPage({ config: { ...config, instagram: { ...config.instagram, embedsEnabled: false } }, content });
    expect(html).not.toContain('volunteer-grid');
    expect(html).not.toContain('<iframe');
    expect(html).toContain("frame-src 'none'");
    expect(html).toContain(t(content, 'manada.queHacemos'));
  });

  it('renders the sandboxed Instagram feed only when embeds are enabled', () => {
    const enabled = { ...config, instagram: { url: 'https://instagram.com/ppp.sensesostre', embedsEnabled: true } };
    const html = renderManadaPage({ config: enabled, content });
    expect(html).toContain('src="https://www.instagram.com/ppp.sensesostre/embed"');
    expect(html).toContain('sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="no-referrer"');
    expect(html).toContain('frame-src https://www.instagram.com');
    expect(html).toContain('href="https://instagram.com/ppp.sensesostre" target="_blank"');
  });

  it('parseInstagramProfileUrl accepts profile URLs only', () => {
    expect(parseInstagramProfileUrl('https://www.instagram.com/abc_1/?hl=es')).toEqual({
      valid: true,
      embedUrl: 'https://www.instagram.com/abc_1/embed',
    });
    for (const bad of ['http://instagram.com/abc', 'https://evil.com/abc', 'https://instagram.com/p/abc', 'https://instagram.com/a/b', 'x']) {
      expect(parseInstagramProfileUrl(bad).valid).toBe(false);
    }
  });
});
