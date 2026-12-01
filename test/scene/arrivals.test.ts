import { describe, expect, it } from "vitest";
import { createArrivals } from "../../src/components/scene/arrivals";

// Tiles that have arrived, put in the scene a frame's worth at a time.

const KB = 1024;

/** A queue with a frame loop draining it, and what's been put in, in order. */
function draining() {
  const arrivals = createArrivals({ on: true });
  const put: string[] = [];

  arrivals.drain();

  const arrive = (name: string, rank: number, priority: number, bytes = KB) =>
    arrivals.arrived({ rank, priority, bytes, apply: () => put.push(name) });

  return { arrivals, put, arrive };
}

/** A clock that's `step` ms on each time it's read. */
function ticking(step: number) {
  let time = 0;

  return () => (time += step);
}

describe("arrived tiles", () => {
  it("wait for a frame, and go in the most wanted first", () => {
    const { arrivals, put, arrive } = draining();

    arrive("trees", 2, 10);
    arrive("far building", 1, 900);
    arrive("ground", 0, 500);
    arrive("near building", 1, 20);

    expect(put).toEqual([]);
    expect(arrivals.waiting).toBe(4);

    arrivals.settle({ ms: 100, bytes: 100 * KB }, () => 0);

    expect(put).toEqual(["ground", "near building", "far building", "trees"]);
    expect(arrivals.waiting).toBe(0);
  });

  it("stop at the bytes a frame may send, the rest next frame", () => {
    const { arrivals, put, arrive } = draining();

    arrive("a", 0, 1, 300 * KB);
    arrive("b", 0, 2, 300 * KB);
    arrive("c", 0, 3, 300 * KB);

    const room = { ms: 100, bytes: 700 * KB };

    expect(arrivals.settle(room, () => 0)).toBe(2);
    expect(put).toEqual(["a", "b"]);
    expect(arrivals.settle(room, () => 0)).toBe(1);
    expect(put).toEqual(["a", "b", "c"]);
  });

  it("stop when the frame's time is spent", () => {
    const { arrivals, put, arrive } = draining();

    for (const name of ["a", "b", "c", "d"]) arrive(name, 0, put.length);

    // Each takes a millisecond: two fit in two.
    arrivals.settle({ ms: 2, bytes: 100 * KB }, ticking(1));

    expect(put).toHaveLength(2);
  });

  it("put one in a frame whatever it takes", () => {
    const { arrivals, put, arrive } = draining();

    arrive("huge", 0, 1, 5000 * KB);
    arrive("next", 0, 2, KB);

    arrivals.settle({ ms: 1, bytes: 100 * KB }, () => 0);

    expect(put).toEqual(["huge"]);
  });

  it("all go in with no room given, as before the first view's in", () => {
    const { arrivals, put, arrive } = draining();

    arrive("a", 1, 1, 5000 * KB);
    arrive("b", 0, 1, 5000 * KB);

    expect(arrivals.settle(null)).toBe(2);
    expect(put).toHaveLength(2);
  });

  it("go in as they land with no frame loop draining them", () => {
    const arrivals = createArrivals({ on: true });
    const put: string[] = [];

    arrivals.arrived({
      rank: 0,
      priority: 0,
      bytes: 0,
      apply: () => put.push("a"),
    });
    expect(put).toEqual(["a"]);

    // And what's waiting when the loop goes isn't left behind.
    const stop = arrivals.drain();

    arrivals.arrived({
      rank: 0,
      priority: 0,
      bytes: 0,
      apply: () => put.push("b"),
    });
    expect(put).toEqual(["a"]);
    stop();
    expect(put).toEqual(["a", "b"]);
  });

  it("go in as they land switched off", () => {
    const arrivals = createArrivals({ on: false });
    const put: string[] = [];

    arrivals.drain();
    arrivals.arrived({
      rank: 0,
      priority: 0,
      bytes: 0,
      apply: () => put.push("a"),
    });

    expect(put).toEqual(["a"]);
  });
});
