// Client script of the Website (design component 14), copied to dist/app.js and loaded as an ES module
// on every page. It only enhances markup that the generator already rendered: without it every page
// still works (all nav links visible, first photo shown, IBAN and Bizum as selectable text).
//
// Rules: no innerHTML with data, no eval, no inline handlers, no network request (CSP connect-src 'none').
// Text is written with textContent; visibility is changed with the `hidden` property only.
//
// Each feature is an exported init function that takes a root (normally `document`) and optional
// dependencies, so it can be tested with a DOM implementation or small fake objects. Each returns a
// small controller object, or null when its markup is not on the page.
//
// Selectors this script relies on (markup contract with src/render/*):
//   Menu_Button ...... button.menu-btn[aria-controls] -> the element with that id (nav#site-nav)
//   Catalog .......... form#filter-panel (or form.filter-panel) with <select name="sex|size|timeRange">,
//                      li.dog-card[data-sex][data-size][data-time-range], #no-results (or .no-results)
//   Dog_Page gallery . .gallery (or [data-gallery]) containing .gallery-slide elements, a
//                      .gallery-controls group and optional .gallery-status. Buttons:
//                      [data-gallery-prev] / [data-gallery-next], else the first / last <button> of
//                      .gallery-controls. Initialised only with 2 or more slides.
//   Hero_Carousel .... .hero (or [data-carousel]) containing .hero-slide elements and a .hero-controls
//                      group (initialised only when that group exists and there are 2 or more slides).
//                      Buttons: [data-carousel-prev] / [data-carousel-pause] / [data-carousel-next],
//                      else the 1st / 2nd / 3rd <button> of .hero-controls (Anterior, Pausar, Siguiente).
//                      Status: [data-carousel-status], else .hero-status.
//   Copy buttons ..... button[data-copy-target="<id>"]; status in the sibling .copy-status
//   Instagram ........ .instagram-embed containing an <iframe>

import { applyFilters } from './applyFilters.js';
import { AUTOPLAY_MS, createState, next, previous, shouldAutoplay, togglePause } from './carousel.js';

/** Media query of the mobile layout, where the Menu_Button is shown (Requirements 12.6 to 12.8). */
export const MOBILE_QUERY = '(max-width: 767px)';
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
/** Time after which an Instagram embed that has not loaded is hidden (Requirements 9.7, 17.9). */
export const EMBED_TIMEOUT_MS = 10000;
/** How long the copy confirmation stays visible. */
export const COPY_STATUS_MS = 4000;

export const TEXT = Object.freeze({
  pause: 'Pausar',
  resume: 'Reanudar',
  copied: 'Copiado',
  copyFailed: 'No se ha podido copiar. Selecciona el texto y cópialo.',
});

/** "Foto 2 de 5" (Requirement 23). */
export function slideStatus(index, count) {
  return `Foto ${index + 1} de ${count}`;
}

// ---------------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------------

function defaultEnv() {
  const g = globalThis;
  return {
    matchMedia: typeof g.matchMedia === 'function' ? g.matchMedia.bind(g) : null,
    setTimeout: g.setTimeout.bind(g),
    clearTimeout: g.clearTimeout.bind(g),
    clipboard: g.navigator && g.navigator.clipboard ? g.navigator.clipboard : null,
    IntersectionObserver: typeof g.IntersectionObserver === 'function' ? g.IntersectionObserver : null,
  };
}

function env(options) {
  return { ...defaultEnv(), ...(options || {}) };
}

function toArray(list) {
  return list ? Array.from(list) : [];
}

function first(root, selectors) {
  for (const selector of selectors) {
    const found = root.querySelector(selector);
    if (found) return found;
  }
  return null;
}

/** Media query list, or null when matchMedia is not available. */
function query(matchMedia, text) {
  if (typeof matchMedia !== 'function') return null;
  try {
    return matchMedia(text) || null;
  } catch {
    return null;
  }
}

function onMediaChange(mql, listener) {
  if (!mql) return;
  if (typeof mql.addEventListener === 'function') mql.addEventListener('change', listener);
  else if (typeof mql.addListener === 'function') mql.addListener(listener);
}

function isEscape(event) {
  return event.key === 'Escape' || event.key === 'Esc';
}

// ---------------------------------------------------------------------------------------------------
// Menu_Button (every page)
// ---------------------------------------------------------------------------------------------------

/**
 * Below 768px hides the nav on load and lets the Menu_Button toggle it; Escape closes the open menu
 * and returns focus to the button. The renderer emits the button with `hidden`, so without this
 * script the button is absent and the nav stays visible (Requirements 12.6 to 12.8).
 * @param {Document} root
 * @param {{ matchMedia?: Function }} [options]
 */
export function initMenu(root, options) {
  const { matchMedia } = env(options);
  const button = root.querySelector('button.menu-btn[aria-controls]');
  if (!button) return null;
  const nav = root.getElementById(button.getAttribute('aria-controls'));
  if (!nav) return null;
  const mobile = query(matchMedia, MOBILE_QUERY);
  const isMobile = () => Boolean(mobile && mobile.matches);

  function setOpen(open) {
    nav.hidden = !open;
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function applyLayout() {
    // Mobile: menu starts closed. Desktop: nav always shown (the button is hidden by CSS).
    if (isMobile()) setOpen(false);
    else {
      nav.hidden = false;
      button.setAttribute('aria-expanded', 'false');
    }
  }

  button.hidden = false;
  applyLayout();
  onMediaChange(mobile, applyLayout);

  button.addEventListener('click', () => {
    setOpen(button.getAttribute('aria-expanded') !== 'true');
  });

  root.addEventListener('keydown', (event) => {
    if (!isEscape(event) || button.getAttribute('aria-expanded') !== 'true') return;
    setOpen(false);
    button.focus();
  });

  return {
    isOpen: () => button.getAttribute('aria-expanded') === 'true',
    setOpen,
  };
}

// ---------------------------------------------------------------------------------------------------
// Catalog filters (perros.html)
// ---------------------------------------------------------------------------------------------------

const FILTER_FIELDS = Object.freeze(['sex', 'size', 'timeRange']);

/**
 * Reads the Dog_Cards into a list, applies `applyFilters` on every Filter_Panel change and toggles the
 * `hidden` attribute of the cards, without reload or network request (Requirements 6.5 to 6.8).
 * @param {Document} root
 * @param {{ setTimeout?: Function }} [options]
 */
export function initFilters(root, options) {
  const { setTimeout } = env(options);
  const form = first(root, ['form#filter-panel', 'form.filter-panel']);
  if (!form) return null;
  const noResults = first(root, ['#no-results', '.no-results']);
  const dogs = toArray(root.querySelectorAll('.dog-card')).map((element) => ({
    element,
    sex: element.getAttribute('data-sex') ?? '',
    size: element.getAttribute('data-size') ?? '',
    timeRange: element.getAttribute('data-time-range') ?? '',
  }));

  function selection() {
    const result = {};
    for (const name of FILTER_FIELDS) {
      const field = form.querySelector(`select[name="${name}"]`);
      result[name] = field ? field.value : '';
    }
    return result;
  }

  function update() {
    const visible = new Set(applyFilters(dogs, selection()));
    for (const dog of dogs) dog.element.hidden = !visible.has(dog);
    if (noResults) noResults.hidden = visible.size > 0;
    return visible.size;
  }

  form.addEventListener('change', update);
  form.addEventListener('input', update);
  // The reset event fires before the fields are reset, so read them on the next task.
  form.addEventListener('reset', () => setTimeout(update, 0));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    update();
  });

  update();
  return { update, dogs };
}

// ---------------------------------------------------------------------------------------------------
// Slide helpers shared by the gallery and the Hero_Carousel
// ---------------------------------------------------------------------------------------------------

function showSlide(slides, index) {
  slides.forEach((slide, i) => {
    slide.hidden = i !== index;
  });
}

function controlButtons(controls, hooks) {
  const buttons = toArray(controls.querySelectorAll('button'));
  return hooks.map(([selector, position]) => {
    const hooked = controls.querySelector(selector);
    if (hooked) return hooked;
    if (position === 'last') return buttons.length > 0 ? buttons[buttons.length - 1] : null;
    return buttons[position] ?? null;
  });
}

// ---------------------------------------------------------------------------------------------------
// Dog_Page gallery
// ---------------------------------------------------------------------------------------------------

/**
 * Previous/next native buttons cycling through every photo (Requirement 15.4). The renderer emits the
 * gallery container only for dogs with more than one photo, so a single-photo Dog_Page stays a static
 * image with no controls or viewer (Requirement 15.7).
 * @param {Document} root
 */
export function initGallery(root) {
  const gallery = first(root, ['[data-gallery]', '.gallery']);
  if (!gallery) return null;
  const slides = toArray(gallery.querySelectorAll('.gallery-slide'));
  const controls = gallery.querySelector('.gallery-controls');
  if (slides.length < 2 || !controls) return null;
  const [prevButton, nextButton] = controlButtons(controls, [
    ['[data-gallery-prev]', 0],
    ['[data-gallery-next]', 'last'],
  ]);
  if (!prevButton || !nextButton || prevButton === nextButton) return null;
  const status = first(gallery, ['[data-gallery-status]', '.gallery-status']);
  let index = 0;

  function render() {
    showSlide(slides, index);
    if (status) status.textContent = slideStatus(index, slides.length);
  }

  function go(step) {
    index = (index + step + slides.length) % slides.length;
    render();
  }

  prevButton.addEventListener('click', () => go(-1));
  nextButton.addEventListener('click', () => go(1));
  controls.hidden = false;
  render();

  return {
    getIndex: () => index,
    next: () => go(1),
    previous: () => go(-1),
  };
}

// ---------------------------------------------------------------------------------------------------
// Hero_Carousel (Front_Page)
// ---------------------------------------------------------------------------------------------------

/**
 * Wires the Hero_Carousel to the pure state module ./carousel.js (Requirement 23). Initialised only
 * when the controls group exists, so zero or one Hero_Photo stays static.
 * @param {Document} root
 * @param {{ matchMedia?: Function, setTimeout?: Function, clearTimeout?: Function }} [options]
 */
export function initHeroCarousel(root, options) {
  const { matchMedia, setTimeout, clearTimeout } = env(options);
  const hero = first(root, ['[data-carousel]', '.hero']);
  if (!hero) return null;
  const controls = hero.querySelector('.hero-controls');
  const slides = toArray(hero.querySelectorAll('.hero-slide'));
  if (!controls || slides.length < 2) return null;
  const [prevButton, pauseButton, nextButton] = controlButtons(controls, [
    ['[data-carousel-prev]', 0],
    ['[data-carousel-pause]', 1],
    ['[data-carousel-next]', 2],
  ]);
  if (!prevButton || !pauseButton || !nextButton) return null;
  const status = first(hero, ['[data-carousel-status]', '.hero-status']);
  const reduced = query(matchMedia, REDUCED_MOTION_QUERY);

  let state = createState({ count: slides.length, reducedMotion: Boolean(reduced && reduced.matches) });
  let timer = null;

  function stopTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  // One 6-second timer, running only while shouldAutoplay is true. Any state change restarts it.
  function schedule() {
    stopTimer();
    if (!shouldAutoplay(state)) return;
    timer = setTimeout(() => {
      timer = null;
      update(next(state));
    }, AUTOPLAY_MS);
  }

  function render() {
    showSlide(slides, state.index);
    if (status) status.textContent = slideStatus(state.index, state.count);
    const label = state.paused ? TEXT.resume : TEXT.pause;
    pauseButton.textContent = label;
    pauseButton.setAttribute('aria-label', label);
  }

  function update(newState) {
    state = newState;
    render();
    schedule();
  }

  prevButton.addEventListener('click', () => update(previous(state)));
  nextButton.addEventListener('click', () => update(next(state)));
  pauseButton.addEventListener('click', () => update(togglePause(state)));

  hero.addEventListener('focusin', () => update({ ...state, focused: true }));
  hero.addEventListener('focusout', (event) => {
    // Moving focus between two controls of the carousel keeps it paused.
    if (event.relatedTarget && hero.contains(event.relatedTarget)) return;
    update({ ...state, focused: false });
  });
  hero.addEventListener('pointerenter', () => update({ ...state, hovered: true }));
  hero.addEventListener('pointerleave', () => update({ ...state, hovered: false }));
  onMediaChange(reduced, (event) => update({ ...state, reducedMotion: Boolean(event.matches) }));

  controls.hidden = false;
  update(state);

  return {
    getState: () => state,
    isTimerRunning: () => timer !== null,
    destroy: stopTimer,
  };
}

// ---------------------------------------------------------------------------------------------------
// Copy buttons (Bizum and bank transfer blocks, ayuda.html)
// ---------------------------------------------------------------------------------------------------

function copyStatusElement(button) {
  const parent = button.parentElement;
  return parent ? parent.querySelector('.copy-status') : null;
}

/**
 * Each "Copiar" button copies the text of the element named by its data-copy-target with
 * navigator.clipboard.writeText and shows a short Spanish confirmation (Requirements 14.9, 14.19).
 * The values stay selectable text, so the blocks work without this script.
 * @param {Document} root
 * @param {{ clipboard?: { writeText(text: string): Promise<void> }, setTimeout?: Function,
 *           clearTimeout?: Function }} [options]
 */
export function initCopyButtons(root, options) {
  const { clipboard, setTimeout, clearTimeout } = env(options);
  const buttons = toArray(root.querySelectorAll('button[data-copy-target]'));
  if (buttons.length === 0) return null;

  for (const button of buttons) {
    const status = copyStatusElement(button);
    let clearTimer = null;

    function show(message) {
      if (!status) return;
      status.textContent = message;
      if (clearTimer !== null) clearTimeout(clearTimer);
      clearTimer = setTimeout(() => {
        status.textContent = '';
        clearTimer = null;
      }, COPY_STATUS_MS);
    }

    button.addEventListener('click', async () => {
      const target = root.getElementById(button.getAttribute('data-copy-target'));
      const text = target ? target.textContent.trim() : '';
      if (!text || !clipboard || typeof clipboard.writeText !== 'function') {
        show(TEXT.copyFailed);
        return;
      }
      try {
        await clipboard.writeText(text);
        show(TEXT.copied);
      } catch {
        show(TEXT.copyFailed);
      }
    });
  }
  return { buttons };
}

// ---------------------------------------------------------------------------------------------------
// Instagram embed fallback
// ---------------------------------------------------------------------------------------------------

/**
 * Hides only the embed container when its iframe has not loaded within EMBED_TIMEOUT_MS; the rest of
 * the page and the Instagram link stay intact (Requirements 9.7, 17.9). The iframes are lazy, so the
 * timeout starts when the embed comes near the viewport (IntersectionObserver), or at once without it.
 * @param {Document} root
 * @param {{ setTimeout?: Function, clearTimeout?: Function, IntersectionObserver?: Function,
 *           timeoutMs?: number }} [options]
 */
export function initInstagramEmbeds(root, options) {
  const { setTimeout, clearTimeout, IntersectionObserver: Observer, timeoutMs = EMBED_TIMEOUT_MS } = env(options);
  const containers = toArray(root.querySelectorAll('.instagram-embed'));
  const embeds = [];

  for (const container of containers) {
    const iframe = container.querySelector('iframe');
    if (!iframe) continue;
    const embed = { container, loaded: false, timer: null };
    embeds.push(embed);

    iframe.addEventListener('load', () => {
      embed.loaded = true;
      if (embed.timer !== null) clearTimeout(embed.timer);
      embed.timer = null;
    });

    const startTimer = () => {
      if (embed.loaded || embed.timer !== null) return;
      embed.timer = setTimeout(() => {
        embed.timer = null;
        if (!embed.loaded) container.hidden = true;
      }, timeoutMs);
    };

    if (Observer) {
      const observer = new Observer(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect();
            startTimer();
          }
        },
        { rootMargin: '200px' },
      );
      observer.observe(container);
    } else {
      startTimer();
    }
  }
  return embeds.length > 0 ? { embeds } : null;
}

// ---------------------------------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------------------------------

const FEATURES = Object.freeze([
  ['menu', initMenu],
  ['filters', initFilters],
  ['gallery', initGallery],
  ['heroCarousel', initHeroCarousel],
  ['copyButtons', initCopyButtons],
  ['instagramEmbeds', initInstagramEmbeds],
]);

/**
 * Runs every feature whose markup is on the page. A failure in one feature does not stop the others.
 * @param {Document} root
 * @param {object} [options] Dependencies passed to each init function.
 */
export function initAll(root, options) {
  const result = {};
  for (const [name, init] of FEATURES) {
    try {
      result[name] = init(root, options);
    } catch (error) {
      result[name] = null;
      if (globalThis.console) globalThis.console.error(`app.js: ${name} failed`, error);
    }
  }
  return result;
}

// Module scripts run after the document is parsed, so the markup is already in place.
if (typeof document !== 'undefined' && document && typeof document.querySelector === 'function') {
  initAll(document);
}
