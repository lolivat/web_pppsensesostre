import { describe, it, expect } from 'vitest';
import {
  AUTOPLAY_MS,
  createState,
  next,
  previous,
  togglePause,
  shouldAutoplay,
} from '../../src/client/carousel.js';

describe('carousel state', () => {
  it('uses a 6-second autoplay interval', () => {
    expect(AUTOPLAY_MS).toBe(6000);
  });

  it('createState applies defaults and normalizes the index', () => {
    expect(createState({ count: 3 })).toEqual({
      index: 0, count: 3, paused: false, reducedMotion: false, hovered: false, focused: false,
    });
    expect(createState({ count: 3, index: 4 }).index).toBe(1);
    expect(createState({ count: 3, index: -1 }).index).toBe(2);
    expect(createState({ count: 0, index: 5 })).toMatchObject({ index: 0, count: 0 });
  });

  it('next wraps from the last slide to 0 and previous wraps from 0 to count - 1', () => {
    const s = createState({ count: 3, index: 2 });
    expect(next(s).index).toBe(0);
    expect(next(createState({ count: 3, index: 0 })).index).toBe(1);
    expect(previous(createState({ count: 3, index: 0 })).index).toBe(2);
    expect(previous(s).index).toBe(1);
  });

  it('does not mutate the input state', () => {
    const s = createState({ count: 3, index: 1 });
    const copy = { ...s };
    next(s);
    previous(s);
    togglePause(s);
    expect(s).toEqual(copy);
  });

  it('next and previous keep index 0 with zero or one photo', () => {
    expect(next(createState({ count: 0 })).index).toBe(0);
    expect(previous(createState({ count: 0 })).index).toBe(0);
    expect(next(createState({ count: 1 })).index).toBe(0);
    expect(previous(createState({ count: 1 })).index).toBe(0);
  });

  it('togglePause flips paused', () => {
    const s = createState({ count: 2 });
    expect(togglePause(s).paused).toBe(true);
    expect(togglePause(togglePause(s)).paused).toBe(false);
  });

  it('shouldAutoplay is true only with several photos and no blocking flag', () => {
    expect(shouldAutoplay(createState({ count: 2 }))).toBe(true);
    expect(shouldAutoplay(createState({ count: 1 }))).toBe(false);
    expect(shouldAutoplay(createState({ count: 0 }))).toBe(false);
    for (const flag of ['reducedMotion', 'paused', 'hovered', 'focused']) {
      expect(shouldAutoplay(createState({ count: 5, [flag]: true }))).toBe(false);
    }
  });
});
