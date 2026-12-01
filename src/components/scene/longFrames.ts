// Which frames ran long, and what was in them: the page's own answer, read
// in the console as it happens, where measuring with scripts/perf/cost.mjs
// is minutes a round. A frame's work is noted as it's done (a staggered
// pass let through, tiles put in, a new chunk of buffers), and a frame that
// starts later than `limit` after the last is logged with what the two
// frames before it held: the main thread's work shows in the gap that
// follows it, the GPU's a frame later still.
//
// ?longframes logs gaps over 25 ms (a refresh missed, at 60 Hz),
// ?longframes=40 over 40. Kept for
// scripts and the console in `__longFrames`: `frames` (the last 200),
// `summary()` (how many, of how many drawn, a count of them by what was
// noted, and how often each thing was noted on any frame, long or not) and
// `reset()`. Off, a note costs a test of a flag.

/** A frame that ran long. */
interface LongFrame {
  /** When it was found out, ms (performance.now). */
  at: number;
  /** The gap since the frame before, ms. */
  ms: number;
  /** What the frame before held: the gap's main-thread work. */
  last: string[];
  /** And the one before that: what the GPU was given a frame earlier. */
  before: string[];
}

/** Gaps over this, ms, are a long frame, unless ?longframes= says. */
const LIMIT = 25;

/** Gaps over this, ms, aren't a frame: the tab came back. */
const PAUSE = 1000;

/** Long frames kept. */
const KEPT = 200;

/** What kind of thing a note is: "tiles 3 (812 KB)" is "tiles". */
const kindOf = (note: string) => note.split(/ [\d(]/)[0];

/** What ?longframes asks for: null without it, its number or LIMIT with. */
function asked() {
  if (typeof location === "undefined") return null;

  const params = new URLSearchParams(location.search);

  if (!params.has("longframes")) return null;

  const value = Number(params.get("longframes"));

  return value > 0 ? value : LIMIT;
}

export function createLongFrames({
  limit = asked(),
  log = (line: string) => console.warn(line),
}: {
  limit?: number | null;
  log?: (line: string) => void;
} = {}) {
  const on = limit !== null;
  const frames: LongFrame[] = [];
  let notes: string[] = [];
  /** The frame before's, where `notes` is the frame just done's. */
  let last: string[] = [];
  let then: number | null = null;
  let drawn = 0;
  let long = 0;
  /** How often each kind of thing's been noted, on any frame. */
  let noted: Record<string, number> = {};

  return {
    on,
    frames,

    /** Something this frame did that could make it long. */
    note(what: string) {
      if (!on) return;

      notes.push(what);
      const kind = kindOf(what);
      noted[kind] = (noted[kind] ?? 0) + 1;
    },

    /**
     * A frame starts, at `now`: the gap since the last is judged, with what
     * the frames before held. `shown` false (the tab's behind, the scene's
     * off screen) and the gap that follows isn't a frame's.
     */
    frame(now: number, shown = true) {
      if (!on) return;

      const gap = then === null ? 0 : now - then;
      then = shown ? now : null;

      if (gap > 0 && gap <= PAUSE) {
        drawn++;

        if (gap > limit) {
          long++;
          const frame = { at: now, ms: gap, last: notes, before: last };
          frames.push(frame);

          if (frames.length > KEPT) frames.shift();

          const held = [
            notes.length ? `last: ${notes.join(", ")}` : null,
            last.length ? `before: ${last.join(", ")}` : null,
          ].filter(Boolean);

          log(
            `[long frame] ${gap.toFixed(0)} ms` +
              (held.length ? ` · ${held.join(" · ")}` : " · nothing noted")
          );
        }
      }

      last = notes;
      notes = [];
    },

    /**
     * How many frames ran long, of how many; `by`, how many of them had
     * each kind of thing noted in the frame before or the one before that;
     * and `noted`, how often each kind was noted on any frame.
     */
    summary() {
      const by: Record<string, number> = {};

      for (const frame of frames) {
        const kinds = new Set([...frame.last, ...frame.before].map(kindOf));

        if (kinds.size === 0) kinds.add("nothing noted");

        for (const kind of kinds) by[kind] = (by[kind] ?? 0) + 1;
      }

      return { long, drawn, by, noted: { ...noted } };
    },

    reset() {
      frames.length = 0;
      notes = [];
      last = [];
      then = null;
      drawn = 0;
      long = 0;
      noted = {};
    },

    /** Whether frames are being judged: shown, and past loading. */
    get judging() {
      return then !== null;
    },

    /** What's been noted this frame so far. */
    get noted() {
      return [...notes];
    },
  };
}

/** The scene's. */
export const longFrames = createLongFrames();

if (longFrames.on && typeof globalThis !== "undefined") {
  // SAFETY: a debugging handle for the console and scripts, typed nowhere.
  (globalThis as { __longFrames?: unknown }).__longFrames = longFrames;
}

/**
 * A long-animation-frame entry, as Chrome gives them: they aren't in
 * TypeScript's DOM types yet.
 */
interface LongAnimationFrame extends PerformanceEntry {
  blockingDuration: number;
  scripts: {
    duration: number;
    invoker?: string;
    sourceFunctionName?: string;
    sourceURL?: string;
  }[];
}

const isLongAnimationFrame = (
  entry: PerformanceEntry
): entry is LongAnimationFrame =>
  "blockingDuration" in entry && "scripts" in entry;

/**
 * The browser's own account of long frames (Chrome's long-animation-frame
 * entries), logged beside the scene's: how long the main thread was blocked
 * and the script that took most of it, which the notes can't say.
 */
export function watchLongAnimationFrames(log = longFrames) {
  if (!log.on || typeof PerformanceObserver === "undefined") return () => {};

  const { supportedEntryTypes } = PerformanceObserver;

  if (!supportedEntryTypes?.includes("long-animation-frame")) return () => {};

  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      // Not the loading's, nor a hidden tab's.
      if (!isLongAnimationFrame(entry) || !log.judging) continue;

      const { duration, blockingDuration, scripts } = entry;
      const [top] = [...scripts].sort((a, b) => b.duration - a.duration);

      const where = top
        ? ` · ${top.sourceFunctionName || top.invoker || "script"} ` +
          `${top.duration.toFixed(0)} ms` +
          (top.sourceURL ? ` (${top.sourceURL.split("/").pop()})` : "")
        : "";

      console.warn(
        `[long frame] main thread ${duration.toFixed(0)} ms, ` +
          `blocked ${blockingDuration.toFixed(0)} ms${where}`
      );
    }
  });

  observer.observe({ type: "long-animation-frame", buffered: false });

  return () => observer.disconnect();
}
