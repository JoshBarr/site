import { describe, expect, it } from "vitest";
import { createStagger, Job } from "../../src/components/scene/stagger";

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
      if (stagger.ask(job)) now.push(job);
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
    stagger.ask("mid");

    stagger.begin();
    expect(stagger.busy).toBe(true);
    expect(stagger.ask("mid")).toBe(true);
    expect(stagger.busy).toBe(true);

    stagger.begin();
    expect(stagger.busy).toBe(false);
  });

  it("forgets a job that stops asking", () => {
    const stagger = driven();

    stagger.begin();
    stagger.ask("picture");
    // Let through here, and no longer wanted.
    stagger.begin();
    stagger.begin();
    stagger.ask("picture");
    stagger.ask("near");
    stagger.begin();

    // It waits again with the rest, no further ahead for having asked.
    expect(stagger.ask("picture")).toBe(false);
    expect(stagger.ask("near")).toBe(true);
  });

  it("lets everything through with no frame loop driving it", () => {
    const stagger = createStagger({ on: true });

    expect(stagger.ask("near")).toBe(true);
    expect(stagger.ask("mid")).toBe(true);
    expect(stagger.waits).toBe(false);

    const release = stagger.drive();

    expect(stagger.waits).toBe(true);
    expect(stagger.ask("near")).toBe(false);
    release();
    expect(stagger.ask("near")).toBe(true);
  });

  it("lets everything through switched off, and gives no turns", () => {
    const stagger = createStagger({ on: false });

    stagger.drive();
    stagger.begin();

    expect(stagger.ask("near")).toBe(true);
    expect(stagger.ask("far")).toBe(true);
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
