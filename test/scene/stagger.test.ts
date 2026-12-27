import { describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three/webgpu";
import {
  createStagger,
  Job,
  scheduleFor,
} from "../../src/components/scene/stagger";

const routine = {
  near: "activity",
  picture: "age",
  mid: "fit",
  far: "sun",
  cloudShadow: "drift",
} as const;

// The frame's occasional work, one job let through a frame.

/**
 * Runs `frames` frames, the jobs in `due(frame)` asking on each until
 * they're let through. Returns which ran on each frame.
 */
function run(
  stagger: ReturnType<typeof createStagger>,
  frames: number,
  due: (frame: number) => Job[]
) {
  const waiting = new Set<Job>();
  const ran: Job[][] = [];

  for (let frame = 0; frame < frames; frame++) {
    stagger.begin();

    for (const job of due(frame)) waiting.add(job);

    const now: Job[] = [];

    for (const job of waiting) {
      if (stagger.ask(job, routine[job])) now.push(job);
    }

    for (const job of now) waiting.delete(job);
    ran.push(now);
  }

  return ran;
}

/** One with a frame loop calling `begin`, as the scene's has. */
function driven() {
  const stagger = createStagger({ on: true });

  stagger.drive();

  return stagger;
}

describe("the frame's staggered work", () => {
  it("isolates camera queues, keeps one across graph replacements and clears it on release", () => {
    const eye = new PerspectiveCamera();
    const schedule = scheduleFor(eye);
    const preview = scheduleFor(eye.clone());
    const release = schedule.drive();
    schedule.begin();
    schedule.invalidate("mid");
    expect(schedule.ask("mid", "casters")).toBe(false);
    expect(preview.dirty("mid")).toBe(false);
    expect(preview.ask("mid", "casters")).toBe(true);
    const next = scheduleFor(eye);
    next.begin();
    expect(next.going).toBe("mid");
    expect(next.ask("mid", "casters")).toBe(true);
    next.invalidate("near");
    release();
    expect(next.dirty("near")).toBe(false);
    expect(next.going).toBeNull();
    expect(next.inspect().frame).toBe(0);
  });

  it("holds invalidations through cooldowns and coalesces them into the latest fit", () => {
    const schedule = driven();
    schedule.begin();
    schedule.invalidate("mid");
    schedule.begin();
    expect(schedule.busy).toBe(false);
    expect(schedule.dirty("mid")).toBe(true);
    expect(schedule.ask("mid", "casters")).toBe(false);
    schedule.invalidate("mid");
    schedule.begin();
    expect(schedule.ask("mid", "fit")).toBe(true);
    expect(schedule.dirty("mid")).toBe(false);
    const snapshot = schedule.inspect();
    expect(snapshot.jobs.mid).toMatchObject({
      last: 3,
      reason: "fit",
      counts: { fit: 1 },
      pending: null,
    });
    schedule.invalidate("mid");
    expect(snapshot.jobs.mid.dirty).toBe(false);
    expect(schedule.dirty("mid")).toBe(true);
  });

  it("keeps every place in the queue through a held frame, but for what can't wait", () => {
    const schedule = driven();
    schedule.begin();
    expect(schedule.ask("mid", "fit")).toBe(false);
    schedule.begin(true);
    expect(schedule.busy).toBe(false);
    expect(schedule.ask("near", "fit")).toBe(false);
    expect(schedule.ask("mid", "fit")).toBe(false);
    expect(schedule.ask("picture", "size")).toBe(true);
    schedule.begin();
    expect(schedule.going).toBe("mid");
  });

  it("admits incompatible pictures immediately without stealing another job's reservation", () => {
    const schedule = driven();
    schedule.begin();
    expect(schedule.ask("near", "first")).toBe(true);
    expect(schedule.ask("mid", "first")).toBe(true);
    expect(schedule.ask("far", "sun")).toBe(false);
    schedule.begin();
    schedule.invalidate("picture");
    expect(schedule.ask("picture", "buildings")).toBe(false);
    expect(schedule.ask("picture", "size")).toBe(true);
    expect(schedule.ask("near", "cut")).toBe(true);
    expect(schedule.ask("cloudShadow", "seek")).toBe(true);
    expect(schedule.ask("far", "sun")).toBe(true);
    expect(schedule.dirty("picture")).toBe(false);
    schedule.begin();
    expect(schedule.going).toBeNull();
    expect(schedule.ask("picture", "lens")).toBe(true);
    expect(schedule.inspect().jobs.picture.counts).toEqual({
      size: 1,
      lens: 1,
    });
  });

  it("lets a job through the frame after it asks", () => {
    const ran = run(driven(), 4, (frame) => (frame === 0 ? ["near"] : []));

    expect(ran).toEqual([[], ["near"], [], []]);
  });

  it("lets through one a frame of those that ask together, in their order", () => {
    // The scene's clock ticks: all three shadow maps want rendering.
    const ran = run(driven(), 5, (frame) =>
      frame === 0 ? ["far", "mid", "near"] : []
    );

    expect(ran).toEqual([[], ["near"], ["mid"], ["far"], []]);
  });

  it("lets through whichever's waited longest", () => {
    const ran = run(driven(), 5, (frame) =>
      frame === 0 ? ["cloudShadow", "far"] : frame === 1 ? ["near"] : []
    );

    // The near map's first in a tie, but came a frame after the others.
    expect(ran).toEqual([[], ["far"], ["cloudShadow"], ["near"], []]);
  });

  it("says whether a frame has a job in it, from the frame's start", () => {
    const stagger = driven();

    stagger.begin();
    expect(stagger.busy).toBe(false);
    stagger.ask("mid", "casters");

    stagger.begin();
    expect(stagger.busy).toBe(true);
    expect(stagger.ask("mid", "casters")).toBe(true);
    expect(stagger.busy).toBe(true);

    stagger.begin();
    expect(stagger.busy).toBe(false);
  });

  it("forgets a job that stops asking", () => {
    const stagger = driven();

    stagger.begin();
    stagger.ask("picture", "age");
    // Let through here, and no longer wanted.
    stagger.begin();
    stagger.begin();
    stagger.ask("picture", "age");
    stagger.ask("near", "fit");
    stagger.begin();

    // It waits again with the rest, no further ahead for having asked.
    expect(stagger.ask("picture", "age")).toBe(false);
    expect(stagger.ask("near", "fit")).toBe(true);
  });

  it("lets everything through with no frame loop driving it", () => {
    const stagger = createStagger({ on: true });

    expect(stagger.ask("near", "fit")).toBe(true);
    expect(stagger.ask("mid", "casters")).toBe(true);
    expect(stagger.waits).toBe(false);

    const release = stagger.drive();

    expect(stagger.waits).toBe(true);
    expect(stagger.ask("near", "fit")).toBe(false);
    release();
    expect(stagger.ask("near", "fit")).toBe(true);
  });

  it("lets everything through switched off, and gives no turns", () => {
    const stagger = createStagger({ on: false });

    stagger.drive();
    stagger.begin();

    expect(stagger.ask("near", "fit")).toBe(true);
    expect(stagger.ask("far", "sun")).toBe(true);
    expect(stagger.turn(4, 1)).toBe(false);
  });

  it("gives what's made every few frames a turn each", () => {
    const stagger = driven();
    const turns: number[][] = [[], [], []];

    for (let frame = 1; frame <= 8; frame++) {
      stagger.begin();

      for (const phase of [0, 1, 2]) {
        if (stagger.turn(4, phase)) turns[phase].push(frame);
      }
    }

    expect(turns).toEqual([
      [4, 8],
      [1, 5],
      [2, 6],
    ]);
  });
});
