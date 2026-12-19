import { describe, expect, it } from "vitest";
import { createGovernor, SCALES } from "../../src/components/scene/governor";

// The scene's render scale, following the time between frames.

/** The screen's refresh, ms: frames come on whole ones. */
const REFRESH = 1000 / 60;

/**
 * Runs the governor for `seconds` on a machine that takes
 * `cost(scale, time, extras)` ms to draw a frame, shown at the screen's next
 * refresh, or every `cap` refreshes at most. Returns the scale each frame
 * was drawn at, and in `extras` whether each had its extras.
 */
function run(
  governor: ReturnType<typeof createGovernor>,
  seconds: number,
  cost: (scale: number, time: number, extras: boolean) => number,
  { cap = 1, steady = true } = {}
) {
  const scales: number[] = [];
  const had: boolean[] = [];
  let scale = 1;
  let extras = governor.extras();

  for (let time = 0; time < seconds * 1000;) {
    const refreshes = Math.max(
      Math.ceil(cost(scale, time, extras) / REFRESH),
      cap
    );

    const interval = refreshes * REFRESH;

    time += interval;
    scale = governor.frame(interval / 1000, steady);
    extras = governor.extras();
    scales.push(scale);
    had.push(extras);
  }

  return Object.assign(scales, { extras: had });
}

/** How many times the scale changed. */
const changes = (scales: number[]) =>
  scales.filter((scale, i) => i > 0 && scale !== scales[i - 1]).length;

describe("createGovernor", () => {
  const governed = () => createGovernor({ fixed: null, on: true });

  it("stays at full size, extras and all, while frames keep up", () => {
    const scales = run(governed(), 120, () => 12);

    expect(new Set(scales)).toEqual(new Set([1]));
    expect(new Set(scales.extras)).toEqual(new Set([true]));
  });

  it("goes without the extras before it draws any smaller", () => {
    // Late with them, in time without.
    const scales = run(governed(), 600, (_, __, extras) => (extras ? 22 : 13));

    expect(new Set(scales)).toEqual(new Set([1]));
    expect(scales.extras.at(-1)).toBe(false);

    // Tried again now and then, each twice as long after the last.
    const tries = scales.extras.filter(
      (extras, i) => extras && !scales.extras[i - 1]
    ).length;

    expect(tries).toBeGreaterThan(0);
    expect(tries).toBeLessThanOrEqual(7);
  });

  it("responds to a sustained 54 FPS without shrinking a scene that keeps up without AO", () => {
    let frame = 0;

    const scales = run(governed(), 5, (_, __, extras) => {
      frame++;

      // Nine submissions in ten refreshes.
      return extras && frame % 9 === 0 ? 18 : 12;
    });

    expect(new Set(scales)).toEqual(new Set([1]));
    expect(scales.extras[90]).toBe(true);
    expect(scales.extras.at(-1)).toBe(false);
  });

  it("responds to the repeating misses of a saturated 58 FPS view", () => {
    let frame = 0;

    const scales = run(governed(), 8, (scale) => {
      frame++;

      return scale === 1 && frame % 29 === 0 ? 18 : 12;
    });

    expect([...new Set(scales)]).toEqual([1, 0.93]);
    expect(scales.extras.at(-1)).toBe(false);
  });

  it("keeps AO through a single long stall or a rare missed refresh", () => {
    const governor = governed();
    let frame = 0;

    const scales = run(governor, 8, () => {
      frame++;

      if (frame === 50) return 200;

      return frame % 60 === 0 ? 19 : 12;
    });

    expect(new Set(scales.extras)).toEqual(new Set([true]));
  });

  it("brings the extras back when the load lifts", () => {
    const governor = governed();

    run(governor, 60, (scale) => 30 * scale * scale);

    const scales = run(governor, 600, () => 10);

    expect(scales.extras.at(-1)).toBe(true);
  });

  it("draws smaller without the extras", () => {
    const scales = run(governed(), 600, (scale) => 30 * scale * scale);

    scales.forEach((scale, i) => {
      if (scale < 1) expect(scales.extras[i]).toBe(false);
    });
  });

  it("takes a smaller resolution step for persistent misses just below 60 FPS", () => {
    let frame = 0;

    const scales = run(governed(), 8, (scale) => {
      frame++;

      return scale === 1 && frame % 9 === 0 ? 18 : 12;
    });

    expect([...new Set(scales)]).toEqual([1, 0.93]);
  });

  it("settles at the size that keeps up, without hunting", () => {
    // 30 ms at full size, by the pixel: under 16.7 from 0.7 down.
    const scales = run(governed(), 600, (scale) => 30 * scale * scale);

    expect(scales.at(-1)).toBe(0.7);

    // Down in two steps, then a try at the next size up now and then, each
    // twice as long after the last: a handful in ten minutes.
    expect(changes(scales)).toBeLessThanOrEqual(14);

    const late = scales.slice(-Math.round(60_000 / REFRESH));

    expect(changes(late)).toBeLessThanOrEqual(2);
  });

  it("goes back up when the load lifts", () => {
    const governor = governed();

    run(governor, 60, (scale) => 30 * scale * scale);

    const scales = run(governor, 600, () => 10);

    expect(scales.at(-1)).toBe(1);
  });

  it("gives up where drawing smaller doesn't help", () => {
    // A browser holding the page to 30 frames a second.
    const scales = run(governed(), 300, () => 10, { cap: 2 });

    expect(Math.min(...scales)).toBe(SCALES.at(-1));
    expect(scales.at(-1)).toBe(1);
    expect(scales.extras.at(-1)).toBe(true);
    // Skip the small step at 30 Hz. Down once, back up once, no more tries.
    expect(scales).not.toContain(0.93);
    expect(changes(scales)).toBe(SCALES.length - 1);
  });

  it("ignores the odd long frame", () => {
    const scales = run(governed(), 120, (_, time) =>
      Math.floor(time / 1000) % 5 === 0 && time % 1000 < 17 ? 120 : 12
    );

    expect(new Set(scales)).toEqual(new Set([1]));
  });

  it("holds while the scene isn't steady", () => {
    const scales = run(governed(), 60, () => 60, { steady: false });

    expect(new Set(scales)).toEqual(new Set([1]));
  });

  it("holds a scale that's asked for", () => {
    const scales = run(createGovernor({ fixed: 0.6, on: true }), 30, () => 60);

    expect(new Set(scales)).toEqual(new Set([0.6]));
    expect(new Set(scales.extras)).toEqual(new Set([true]));
  });

  it("holds at full size when it's off", () => {
    const scales = run(
      createGovernor({ fixed: null, on: false }),
      30,
      () => 60
    );

    expect(new Set(scales)).toEqual(new Set([1]));
    expect(new Set(scales.extras)).toEqual(new Set([true]));
  });
});
