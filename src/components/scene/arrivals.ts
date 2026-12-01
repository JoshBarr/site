import { longFrames } from "./longFrames";
import { switchedOff } from "./stats";

// A tile that's been fetched and decoded still has to be put in the scene:
// copied into shared buffers, sent to the GPU, lights made for it. Done as
// each one lands, that's between frames, as many as land together, on top
// of whatever the next frame holds: a stutter as tiles stream in. So what's
// arrived waits here, and a frame puts in as much as it has room for: what's
// most wanted first, until its time or the bytes it sends are spent. One a
// frame at least, so it always moves.
//
// ?off=arrivals: each is put in as it lands, as it was. ?arrivalms= and
// ?arrivalkb= try other budgets.

/** A tile that's arrived, and what puts it in the scene. */
export interface Arrival {
  /** Which layer's: lower goes first (the ground, then what stands on it). */
  rank: number;
  /** Within a layer, lower goes first: as it was asked for. */
  priority: number;
  /** What putting it in sends to the GPU. */
  bytes: number;
  apply: () => void;
}

/** What a frame may spend putting tiles in. */
export interface Room {
  ms: number;
  bytes: number;
}

function given(name: string) {
  if (typeof location === "undefined") return undefined;

  const value = Number(new URLSearchParams(location.search).get(name));

  return value > 0 ? value : undefined;
}

const MS = given("arrivalms") ?? 2;
const BYTES = (given("arrivalkb") ?? 1024) * 1024;

/**
 * A frame's room, and half of it for a frame that renders a shadow map or
 * the mirror's land as well (see ./stagger.ts). Guesses, not yet measured:
 * the time is the main thread's, which has 8 ms or more to spare of an M1's
 * frame, and a terrain tile is a third of a megabyte.
 */
export const ROOM: Room = { ms: MS, bytes: BYTES };
export const TIGHT: Room = { ms: MS / 2, bytes: BYTES / 2 };

const queued = () =>
  typeof location === "undefined" || !switchedOff("arrivals");

export function createArrivals({ on = queued() }: { on?: boolean } = {}) {
  const waiting: Arrival[] = [];
  let drains = 0;

  /** Everything waiting, put in now. */
  const flush = () => {
    for (const { apply } of waiting.splice(0)) apply();
  };

  return {
    /** How many wait. */
    get waiting() {
      return waiting.length;
    },

    /**
     * Counted as drained, `settle` called each frame, until the returned's
     * called. With nothing draining, an arrival's put in as it lands.
     */
    drain() {
      drains++;

      return () => {
        drains--;

        if (drains === 0) flush();
      };
    },

    /** A tile's landed: it waits for a frame with room. */
    arrived(arrival: Arrival) {
      if (!on || drains === 0) arrival.apply();
      else waiting.push(arrival);
    },

    /**
     * Puts in what there's `room` for this frame, the most wanted first, and
     * one whatever it takes; with no `room` given, all of it. How many went
     * in.
     */
    settle(room: Room | null, now: () => number = () => performance.now()) {
      if (waiting.length === 0) return 0;

      if (!room) {
        const count = waiting.length;
        flush();
        longFrames.note(`tiles ${count} (all waiting)`);

        return count;
      }

      waiting.sort((a, b) => a.rank - b.rank || a.priority - b.priority);

      const started = now();
      let sent = 0;
      let count = 0;

      while (waiting.length) {
        const next = waiting[0];

        if (count > 0 && sent + next.bytes > room.bytes) break;
        waiting.shift();
        next.apply();
        sent += next.bytes;
        count++;

        if (now() - started >= room.ms) break;
      }

      if (longFrames.on) {
        longFrames.note(
          `tiles ${count} (${(sent / 1024).toFixed(0)} KB, ` +
            `${(now() - started).toFixed(1)} ms, ${waiting.length} left)`
        );
      }

      return count;
    },
  };
}

/** The scene's. */
export const arrivals = createArrivals();
