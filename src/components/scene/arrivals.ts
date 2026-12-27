import { longFrames } from "./longFrames";
import { switchedOff } from "./stats";
import { type Claim, Demand } from "./world/residency";

// A tile that's been fetched and decoded still has to be put in the scene:
// copied into shared buffers, sent to the GPU, lights made for it. Done as
// each one lands, that's between frames, as many as land together, on top
// of whatever the next frame holds: a stutter as tiles stream in. So what's
// arrived waits here, and a frame puts in as much as it has room for: what's
// most wanted first, until its time or the bytes it sends are spent. One a
// budgeted frame at least, apart from one selection on a camera cut. One too
// big for a frame goes in over several, if it can (`ahead`): the close-up
// tiles of buildings run to 5 MB, and all of one at once dropped a frame.
//
// ?off=arrivals: each is put in as it lands, as it was. ?arrivalms= and
// ?arrivalkb= try other budgets. ?off=residency keeps layer-first uploads.

/** A tile that's arrived, and what puts it in the scene. */
export interface Arrival {
  /** Break ties between equally urgent layers. */
  rank: number;
  /** Live even while waiting for room to upload. */
  claim: Claim;
  /** What putting it in sends to the GPU. */
  bytes: number;
  /**
   * Sends about so many bytes of it before its turn to be put in, and says
   * how many it was: none, and it's put in at once. Nothing shows until
   * `apply`, which sends what's left.
   */
  ahead?: (bytes: number) => number;
  apply: () => void;
}

/** What a frame may spend putting tiles in. */
export interface Room {
  ms: number;
  bytes: number;
  /** The selectors haven't seen the camera cut yet. */
  cut?: boolean;
}

function given(name: string) {
  if (typeof location === "undefined") return undefined;

  const value = Number(new URLSearchParams(location.search).get(name));

  return value > 0 ? value : undefined;
}

const MS = given("arrivalms") ?? 2;
const BYTES = (given("arrivalkb") ?? 768) * 1024;

/**
 * A frame's room, and half of it for a frame that renders a shadow map or
 * the mirror's land as well (see ./stagger.ts). The time is a guess: the main
 * thread's, which has 8 ms or more to spare of an M1's frame. The bytes were
 * measured flying over the city at night: with 1 MB a frame, the frames that
 * sent it all were late five times as often as the rest. With 768 KB none
 * were, and 95% as much went in. With 640 KB only 70% did.
 */
export const ROOM: Room = { ms: MS, bytes: BYTES };
export const TIGHT: Room = { ms: MS / 2, bytes: BYTES / 2 };

/** Less room than this isn't worth starting on a big one with. */
const PART = 128 * 1024;

const queued = () =>
  typeof location === "undefined" || !switchedOff("arrivals");

export function createArrivals({
  on = queued(),
  byLayer = typeof location !== "undefined" && switchedOff("residency"),
} = {}) {
  const waiting: Arrival[] = [];
  let drains = 0;
  let deferred = false;

  function order(a: Arrival, b: Arrival) {
    return (
      (!byLayer && a.claim.demand - b.claim.demand) ||
      a.rank - b.rank ||
      a.claim.priority - b.claim.priority
    );
  }

  // A second terrain refinement can be too large for the remaining
  // space for many consecutive frames. Check the first refinement of
  // each other family. Never jump a gap or reorder siblings in a family.
  function fitting(bytes: number) {
    const first = waiting[0];

    if (first.bytes <= bytes || (first.ahead && bytes >= PART)) return 0;

    if (byLayer || first.claim.demand !== Demand.Detail) return -1;
    let rank = first.rank;

    for (let i = 1; i < waiting.length; i++) {
      const item = waiting[i];

      if (item.claim.demand !== Demand.Detail) break;

      if (item.rank === rank) continue;

      if (item.bytes <= bytes) return i;
      rank = item.rank;
    }

    return -1;
  }

  /** Everything waiting, put in now. */
  const flush = () => {
    deferred = false;

    for (const { apply } of waiting.splice(0)) apply();
  };

  return {
    /** How many wait. */
    get waiting() {
      return waiting.length;
    },

    /** Don't start speculative reads while decoded pages from any family
     * are still waiting for upload space. Always allow real view demand. */
    get canPreload() {
      return byLayer || waiting.length === 0;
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

      // Leave the pool untouched for one selection on a cut. The next
      // drain sees the new claims, including work decoded before the cut.
      if (room.cut && !byLayer && !deferred) {
        deferred = true;

        return 0;
      }

      deferred = false;
      waiting.sort(order);

      const started = now();
      let sent = 0;
      let count = 0;

      while (waiting.length) {
        const left = room.bytes - sent;
        const index = count ? fitting(left) : 0;

        if (index < 0) break;
        const next = waiting[index];

        if (next.ahead && next.bytes > left) {
          const part = next.ahead(left);

          if (part > 0) {
            next.bytes = Math.max(0, next.bytes - part);
            sent += part;
            break;
          }
        }

        if (index) waiting.splice(index, 1);
        else waiting.shift();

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
