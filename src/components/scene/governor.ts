import { switchedOff } from "./stats";

// What a frame costs is nearly all per pixel, and the quality tiers are
// fixed: a machine slower than the ones they were tuned on drops frames at
// every size. So the scene's own pass (not the canvas: the clouds, the lens
// and the dither keep theirs) is drawn smaller, by what the frames take, and
// stretched back over the canvas. Before it's any smaller, the frame goes
// without its extras: what the picture's better for and whole without (the
// buildings' ambient occlusion, ./ao.ts). They're the first to go and the
// last to come back.

const FINE_SCALE = 0.93;

/** The sizes the scene's drawn at, of the canvas's each way, largest first. */
export const SCALES = [1, FINE_SCALE, 0.85, 0.7, 0.6, 0.5];

/**
 * What the frame's drawn as, best first: with the extras at full size,
 * then each size without them.
 */
const LEVELS = [
  { scale: SCALES[0], extras: true },
  ...SCALES.map((scale) => ({ scale, extras: false })),
];

/**
 * The time between frames to hold, ms: 60 a second. A faster screen isn't
 * chased, and a slower one, or a browser holding the page to 30, is found
 * out by drawing smaller making no difference (see `futile`).
 */
const BUDGET = 1000 / 60;

// Respond to a missed refresh roughly every twenty frames. Give any one
// stall at most one missed refresh in this test, so a slow asset or GC
// pause can't look like sustained GPU load. Keep real times for recovery.
const OVER = 1.05;

/** Frames are averaged over this long before anything's decided, ms. */
const WINDOW = 2000;

/**
 * Longer than this, ms, wasn't a frame: the tab came back, or something
 * loaded.
 */
const PAUSE = 250;

/** After a change, frames aren't counted for this long, ms: it hitches. */
const SETTLE = 500;

/**
 * With frames tied to the screen there's no seeing how much room there is,
 * only whether they're late. So after this long without late frames, s, the
 * next size up is tried; when that fails it's twice as long until the next
 * try, up to MAX_WAIT, and back to this when one holds.
 */
const FIRST_WAIT = 6;
const MAX_WAIT = 300;

/**
 * At the smallest size, frames must have got this much shorter than at full
 * size with the extras, or neither was what made them slow: it goes back to
 * that, and what they took there becomes the budget.
 */
const GAIN = 0.15;

/** The scale the page asks for outright (?scale=0.7), or null. */
function askedScale() {
  const params = new URLSearchParams(globalThis.location?.search ?? "");
  const asked = Number(params.get("scale"));

  return params.has("scale") && asked > 0 && asked <= 1 ? asked : null;
}

/**
 * Whether the scale follows the frame time here. Not for scripts driving the
 * browser: the before/after shots (and their sizes) would differ by how busy
 * the machine was. ?governor turns it on for them all the same.
 */
function governed() {
  const params = new URLSearchParams(globalThis.location?.search ?? "");

  if (switchedOff("governor") || askedScale() !== null) return false;

  return params.has("governor") || !globalThis.navigator?.webdriver;
}

let current = 1;

/** The scale the scene was last drawn at, for the frame report. */
export function renderScale() {
  return current;
}

/**
 * Picks the scene pass's scale from the time between frames. Call `frame`
 * once a frame with the time since the last, s, and whether the scene's
 * steady: on screen, loaded, and drawing as fast as it can. It answers with
 * the scale to draw this frame at, one of SCALES (or the page's ?scale=);
 * `extras` is whether there's time in it for them too.
 */
export function createGovernor({
  fixed = askedScale(),
  on = governed(),
}: { fixed?: number | null; on?: boolean } = {}) {
  let level = 0;
  let budget = BUDGET;
  // The window so far.
  let sum = 0;
  let capped = 0;
  let count = 0;
  let settling = 0;
  // Time without late frames, s, and how long it must be to try a size up.
  let calm = 0;
  let wait = FIRST_WAIT;
  // Whether the size was just stepped up, to see if it holds.
  let trying = false;
  // What frames took at full size, when they were first too slow.
  let atFull: number | null = null;

  const restart = () => {
    sum = 0;
    capped = 0;
    count = 0;
  };

  const change = (to: number) => {
    level = to;
    calm = 0;
    settling = SETTLE;
  };

  /** A window's average, ms: what to do about it. */
  const decide = (mean: number, over: boolean) => {
    if (over) {
      if (trying) {
        // The size up didn't hold.
        trying = false;
        wait = Math.min(wait * 2, MAX_WAIT);
        change(level + 1);
      } else if (level < LEVELS.length - 1) {
        if (level === 0) atFull = mean;

        // The 93% step saves at most 14% of the scene's pixel work.
        // On a large overrun go straight from full size to 85% as before.
        const skip =
          LEVELS[level + 1].scale === FINE_SCALE && mean > budget * 1.2;

        change(level + (skip ? 2 : 1));
      } else if (atFull !== null && mean > atFull * (1 - GAIN)) {
        // Futile: it's the screen, the browser or the processor.
        budget = Math.max(mean, atFull);
        atFull = null;
        change(0);
      }

      return;
    }

    if (trying) {
      trying = false;
      wait = FIRST_WAIT;
    }

    if (level === 0) return;

    calm += WINDOW / 1000;

    if (calm >= wait) {
      trying = true;
      change(level - 1);
    }
  };

  return {
    frame(delta: number, steady: boolean) {
      if (fixed !== null) return (current = fixed);

      const ms = delta * 1000;

      if (!on || !steady || ms > PAUSE) {
        restart();

        return (current = LEVELS[level].scale);
      }

      if (settling > 0) {
        settling -= ms;

        return (current = LEVELS[level].scale);
      }

      sum += ms;
      capped += Math.min(ms, 2 * budget);
      count++;

      if (sum >= WINDOW) {
        decide(sum / count, capped / count > budget * OVER);
        restart();
      }

      return (current = LEVELS[level].scale);
    },

    /**
     * Whether the frame has time for its extras. A page that asks for a
     * scale gets them at it.
     */
    extras() {
      return fixed !== null || LEVELS[level].extras;
    },
  };
}
