import { switchedOff } from "./stats";

// Some of a frame's work isn't every frame's: the shadow maps that follow
// the view, the clouds' shadow, the land kept in the sea's mirror. Each is
// set off by a clock or a change of its own (a tenth of a second gone, the
// camera past a step, the sun moved, tiles in), and left to themselves
// several land on one frame: when the scene's clock ticks, the near, mid and
// far shadow maps all render at once. So each asks here first, and one is
// let through a frame, whichever's waited longest. What's due stays due:
// their clocks say whether, this says which frame.
//
// And what's made every few frames with the camera still (./stillView.ts)
// takes its turn on a frame of its own, by `turn`, not all on the same one.
//
// ?off=stagger: everything's let through as it asks, and nothing takes
// turns, as it was.

/**
 * What asks, in the order ties go: the near shadow map, the land in the
 * sea's mirror, the mid and far shadow maps, the clouds' shadow.
 */
const JOBS = ["near", "picture", "mid", "far", "cloudShadow"] as const;

export type Job = (typeof JOBS)[number];

function staggered() {
  return typeof location === "undefined" || !switchedOff("stagger");
}

/**
 * Lets one job through a frame. `begin` starts each frame, and settles
 * which of the jobs that asked during the last one goes now: so a job waits
 * a frame at least, and what else the frame does (see ./arrivals.ts) can
 * know from its start whether one's in it. Until something's calling
 * `begin` (see `drive`), nothing waits.
 */
export function createStagger({ on = staggered() }: { on?: boolean } = {}) {
  let frame = 0;
  let drivers = 0;
  /** The job let through this frame, until it's asked and gone. */
  let granted: Job | null = null;
  /** The job let through this frame, asked for yet or not. */
  let going: Job | null = null;
  const asking = new Set<Job>();
  /** The frame each waiting job first asked on. */
  const since = new Map<Job, number>();

  return {
    /** Counted as driven, `begin` called each frame, until the returned's called. */
    drive() {
      drivers++;

      return () => {
        drivers--;

        if (drivers > 0) return;
        granted = null;
        going = null;
        asking.clear();
        since.clear();
      };
    },

    /** A new frame: the job that's waited longest of those asking goes. */
    begin() {
      frame++;
      granted = null;

      for (const job of JOBS) {
        // One that's stopped asking has lost its place.
        if (!asking.has(job)) {
          since.delete(job);
        } else if (granted === null || since.get(job)! < since.get(granted)!) {
          granted = job;
        }
      }

      asking.clear();
      going = granted;
    },

    /**
     * Asked by a job each frame it's due, until it's told yes: then it does
     * its work, that frame.
     */
    ask(job: Job) {
      if (!on || drivers === 0) return true;

      if (granted === job) {
        granted = null;
        since.delete(job);

        return true;
      }

      if (!since.has(job)) since.set(job, frame);
      asking.add(job);

      return false;
    },

    /**
     * Whether this frame is the turn of what's made every `every` frames, on
     * the `phase`th of them. Never, undriven or switched off: it keeps its
     * own count then.
     */
    turn(every: number, phase: number) {
      return on && drivers > 0 && frame % every === phase % every;
    },

    /**
     * Whether asking means waiting a frame or more: a job on a clock asks
     * that much ahead of when it's due.
     */
    get waits() {
      return on && drivers > 0;
    },

    /** Whether a job was let through this frame. */
    get busy() {
      return going !== null;
    },

    /** The job let through this frame, if one was. */
    get going() {
      return going;
    },
  };
}

/** The scene's. */
export const stagger = createStagger();
