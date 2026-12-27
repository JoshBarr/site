import type { Camera } from "three/webgpu";
import { switchedOff } from "./stats";

// One ordinary refresh per frame. The previous frame's requests let pacing
// reserve upload time before simulation. Owners recheck their inputs before
// spending a turn, so a cancelled request never renders an obsolete view.
const JOBS = ["near", "picture", "mid", "far", "cloudShadow"] as const;

export type Job = (typeof JOBS)[number];

type Jump = "cut" | "seek";

type Shadow = "sun" | "casters";

interface Reasons {
  near: Jump | Shadow | "fit" | "activity" | "mode";
  mid: Shadow | "fit";
  far: Shadow;
  picture:
    | Jump
    | "size"
    | "lens"
    | "age"
    | "moved"
    | "turned"
    | "sun"
    | "tide"
    | "buildings";
  cloudShadow: Jump | "drift";
}

type Reason = "first" | Reasons[Job];

// A missing or incompatible image cannot wait behind a periodic refresh.
// The mid and regional maps can still be sampled through a camera cut.
function immediate(reason: Reason) {
  return (
    reason === "first" ||
    reason === "cut" ||
    reason === "seek" ||
    reason === "size" ||
    reason === "lens"
  );
}

interface JobState {
  dirty: boolean;
  since: number;
  requested: number;
  pending: Reason | null;
  last: number;
  reason: Reason | null;
  counts: Partial<Record<Reason, number>>;
}

function jobState(): JobState {
  return {
    dirty: false,
    since: 0,
    requested: -1,
    pending: null,
    last: 0,
    reason: null,
    counts: {},
  };
}

function jobs() {
  return {
    near: jobState(),
    picture: jobState(),
    mid: jobState(),
    far: jobState(),
    cloudShadow: jobState(),
  };
}

function staggered() {
  return typeof location === "undefined" || !switchedOff("stagger");
}

export function createStagger({ on = staggered() }: { on?: boolean } = {}) {
  let frame = 0;
  let drivers = 0;
  let state = jobs();
  let granted: Job | null = null;
  let going: Job | null = null;

  return {
    drive() {
      drivers++;

      return () => {
        if (--drivers > 0) return;
        frame = 0;
        granted = going = null;
        state = jobs();
      };
    },

    /**
     * Oldest request first. JOBS breaks ties independently of hook order.
     * `held`, they all wait for another frame.
     */
    begin(held = false) {
      granted = null;

      for (const job of JOBS) {
        const slot = state[job];

        if (slot.requested !== frame) slot.pending = null;

        if (slot.pending && (!granted || slot.since < state[granted].since))
          granted = job;
      }

      if (held) granted = null;

      frame++;
      going = granted;
    },

    // A tile may arrive before its reader is visible or eligible. Coalesce
    // changes until admission, without reserving a turn during the cooldown.
    invalidate(job: Exclude<Job, "cloudShadow">) {
      state[job].dirty = true;
    },

    dirty(job: Exclude<Job, "cloudShadow">) {
      return state[job].dirty;
    },

    /** Ask each frame while due. Only change the cached fit on admission. */
    ask<K extends Job>(job: K, reason: Reasons[K] | "first") {
      const slot = state[job];

      if (on && drivers && granted !== job && !immediate(reason)) {
        if (!slot.pending) slot.since = frame;
        slot.requested = frame;
        slot.pending = reason;

        return false;
      }

      if (granted === job) granted = null;
      slot.dirty = false;
      slot.pending = null;
      slot.last = frame;
      slot.reason = reason;
      slot.counts[reason] = (slot.counts[reason] ?? 0) + 1;

      return true;
    },

    /** Still views fall back to their own age without an active driver. */
    turn(every: number, phase: number) {
      return on && drivers > 0 && frame % every === phase % every;
    },

    get waits() {
      return on && drivers > 0;
    },

    /** The reservation survives consumption for the whole upload budget. */
    get busy() {
      return going !== null;
    },

    get going() {
      return going;
    },

    /** Copy only on demand for ?cost. Admissions count CPU decisions, not GPU draws. */
    inspect() {
      return structuredClone({ frame, going, jobs: state });
    },
  };
}

export type RefreshSchedule = ReturnType<typeof createStagger>;

const schedules = new WeakMap<Camera, RefreshSchedule>();

/** The main eye owns the queue across graph swaps. Secondary cameras are
 * consumers of its budget. A standalone preview has no pacing driver. */
export function scheduleFor(camera: Camera) {
  let schedule = schedules.get(camera);

  if (!schedule) {
    schedule = createStagger();
    schedules.set(camera, schedule);
  }

  return schedule;
}
