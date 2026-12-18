// Hero_Carousel state module (Requirement 23).
// Pure, browser-compatible ES module: no DOM access, no Node-only imports.
// Every function returns a new state object and never mutates its input.
//
// state: { index, count, paused, reducedMotion, hovered, focused }

/** Autoplay interval in milliseconds (Requirement 23.8). */
export const AUTOPLAY_MS = 6000;

/**
 * Builds a carousel state with safe defaults.
 * @param {{ count: number, index?: number, paused?: boolean, reducedMotion?: boolean,
 *           hovered?: boolean, focused?: boolean }} init
 */
export function createState({
  count,
  index = 0,
  paused = false,
  reducedMotion = false,
  hovered = false,
  focused = false,
}) {
  const n = Number.isInteger(count) && count > 0 ? count : 0;
  const i = n > 0 && Number.isInteger(index) ? ((index % n) + n) % n : 0;
  return {
    index: i,
    count: n,
    paused: Boolean(paused),
    reducedMotion: Boolean(reducedMotion),
    hovered: Boolean(hovered),
    focused: Boolean(focused),
  };
}

/** Moves to the next slide; the last slide wraps to 0 (Requirement 23.4). */
export function next(state) {
  if (state.count < 1) return { ...state };
  return { ...state, index: (state.index + 1) % state.count };
}

/** Moves to the previous slide; slide 0 wraps to count - 1 (Requirement 23.4). */
export function previous(state) {
  if (state.count < 1) return { ...state };
  return { ...state, index: (state.index - 1 + state.count) % state.count };
}

/** Flips the user pause flag ("Pausar" / "Reanudar", Requirement 23.10). */
export function togglePause(state) {
  return { ...state, paused: !state.paused };
}

/**
 * True only when autoplay may advance the slide: more than one photo, no reduced motion,
 * not paused by the user, and no pointer hover or keyboard focus inside the carousel
 * (Requirements 23.8, 23.9, 23.10, 23.11, 23.12).
 */
export function shouldAutoplay(state) {
  return (
    state.count > 1 &&
    !state.reducedMotion &&
    !state.paused &&
    !state.hovered &&
    !state.focused
  );
}
