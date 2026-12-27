import { describe, expect, it } from "vitest";
import { createArrivals } from "../../src/components/scene/arrivals";
import {
  type Claim,
  Demand,
  Layer,
} from "../../src/components/scene/world/residency";

// Tiles that have arrived, put in the scene a frame's worth at a time.

const KB = 1024;

/** A queue with a frame loop draining it, and what's been put in, in order. */
function draining(byLayer = false) {
  const arrivals = createArrivals({ on: true, byLayer });
  const put: string[] = [];

  arrivals.drain();

  function arrive(
    name: string,
    rank: number,
    priority: number,
    bytes = KB,
    demand: Demand = Demand.Coverage
  ) {
    const claim: Claim = { priority, demand };
    arrivals.arrived({ rank, claim, bytes, apply: () => put.push(name) });

    return claim;
  }

  return { arrivals, put, arrive };
}

/** A clock that's `step` ms on each time it's read. */
function ticking(step: number) {
  let time = 0;

  return () => (time += step);
}

describe("arrived tiles", () => {
  it("fills gaps across families before refining, serving other views or warming caches", () => {
    const { arrivals, put, arrive } = draining();
    arrive("city preload", Layer.Buildings, 1, KB, Demand.Preload);
    arrive("far shadow", Layer.Terrain, 1, KB, Demand.Secondary);
    arrive("building siblings", Layer.Buildings, 2, KB, Demand.Detail);
    arrive("denser prefix", Layer.Trees, 1, KB, Demand.Detail);
    arrive("finer ground", Layer.Terrain, 3, KB, Demand.Detail);
    arrive("forest", Layer.Trees, 30);
    arrive("city", Layer.Buildings, 50);
    arrive("ground", Layer.Terrain, 100);
    expect(arrivals.canPreload).toBe(false);
    const room = { ms: 2, bytes: 3 * KB };
    arrivals.settle(room, () => 0);
    expect(put).toEqual(["ground", "city", "forest"]);
    arrivals.settle(room, () => 0);
    expect(put.slice(3)).toEqual([
      "finer ground",
      "building siblings",
      "denser prefix",
    ]);
    expect(arrivals.canPreload).toBe(false);
    arrivals.settle(room, () => 0);
    expect(put.slice(6)).toEqual(["far shadow", "city preload"]);
    expect(arrivals.canPreload).toBe(true);
  });

  it("lets a cut refresh queued claims before spending the next tight frame", () => {
    const { arrivals, put, arrive } = draining();
    const old = arrive("old ground", Layer.Terrain, 0);
    const next = arrive("new forest", Layer.Trees, 10, KB, Demand.Preload);
    arrive("mirror", Layer.Buildings, 1, KB, Demand.Secondary);
    const room = { ms: 1, bytes: KB };
    expect(arrivals.settle({ ...room, cut: true })).toBe(0);
    expect(arrivals.waiting).toBe(3);
    next.demand = Demand.Coverage;
    old.demand = Demand.Preload;

    while (arrivals.waiting) arrivals.settle(room, () => 0);
    expect(put).toEqual(["new forest", "mirror", "old ground"]);
  });

  it("retains the layer-first comparison path", () => {
    const { arrivals, put, arrive } = draining(true);
    arrive("forest", Layer.Trees, 0);
    arrive("preload", Layer.Buildings, 99, KB, Demand.Preload);
    expect(arrivals.canPreload).toBe(true);
    arrivals.settle({ ms: 1, bytes: KB, cut: true }, () => 0);
    expect(put).toEqual(["preload"]);
  });

  it("fits equal refinements into the tail without jumping a sibling or spending on preloads", () => {
    const { arrivals, put, arrive } = draining();
    arrive("ground 1", Layer.Terrain, 1, 328 * KB, Demand.Detail);
    arrive("ground 2", Layer.Terrain, 2, 328 * KB, Demand.Detail);
    arrive("city 1", Layer.Buildings, 1, 200 * KB, Demand.Detail);
    arrive("city 2", Layer.Buildings, 2, 20 * KB, Demand.Detail);
    arrive("trees 1", Layer.Trees, 1, 72 * KB, Demand.Detail);
    arrive("trees 2", Layer.Trees, 2, 36 * KB, Demand.Detail);
    arrive("preload", Layer.Buildings, 3, KB, Demand.Preload);
    arrivals.settle({ ms: 1, bytes: 512 * KB }, () => 0);
    expect(put).toEqual(["ground 1", "trees 1", "trees 2"]);
    expect(arrivals.waiting).toBe(4);
  });

  it("never passes uncovered ground, even on repeated cuts", () => {
    const { arrivals, put, arrive } = draining();
    arrive("ground 1", Layer.Terrain, 1, 328 * KB);
    arrive("ground 2", Layer.Terrain, 2, 328 * KB);
    arrive("trees", Layer.Trees, 1, KB);
    const room = { ms: 1, bytes: 512 * KB, cut: true };
    expect(arrivals.settle(room, () => 0)).toBe(0);
    expect(arrivals.settle(room, () => 0)).toBe(1);
    expect(put).toEqual(["ground 1"]);
  });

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

  it("send one too big for a frame over several, and only then put it in", () => {
    const { arrivals, put, arrive } = draining();
    const parts: number[] = [];

    arrive("small", 0, 1, 200 * KB);
    arrivals.arrived({
      rank: 1,
      claim: { demand: Demand.Coverage, priority: 1 },
      bytes: 2500 * KB,
      ahead: (bytes) => {
        parts.push(bytes / KB);

        return bytes;
      },
      apply: () => put.push("city"),
    });
    arrive("trees", 2, 1, 200 * KB);

    const frames = Array.from({ length: 4 }, () => {
      arrivals.settle({ ms: 100, bytes: 1000 * KB }, () => 0);

      return put.slice();
    });

    // What's left of it, 700 KB, goes as it's put in.
    expect(parts).toEqual([800, 1000]);
    expect(frames).toEqual([
      ["small"],
      ["small"],
      ["small", "city", "trees"],
      ["small", "city", "trees"],
    ]);
  });

  it("put in one that has nothing to send ahead, and don't start one with scraps of room", () => {
    const { arrivals, put, arrive } = draining();
    const big = { ahead: () => 0, bytes: 5000 * KB };
    const claim = { demand: Demand.Coverage, priority: 1 };

    arrivals.arrived({ ...big, rank: 1, claim, apply: () => put.push("gone") });
    arrivals.settle({ ms: 1, bytes: 100 * KB }, () => 0);
    expect(put).toEqual(["gone"]);

    arrive("small", 0, 1, 950 * KB);
    arrivals.arrived({ ...big, rank: 1, claim, apply: () => put.push("big") });
    arrivals.settle({ ms: 1, bytes: 1000 * KB }, () => 0);
    expect(put).toEqual(["gone", "small"]);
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
      claim: { demand: Demand.Coverage, priority: 0 },
      bytes: 0,
      apply: () => put.push("a"),
    });
    expect(put).toEqual(["a"]);

    // And what's waiting when the loop goes isn't left behind.
    const stop = arrivals.drain();

    arrivals.arrived({
      rank: 0,
      claim: { demand: Demand.Coverage, priority: 0 },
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
      claim: { demand: Demand.Coverage, priority: 0 },
      bytes: 0,
      apply: () => put.push("a"),
    });

    expect(put).toEqual(["a"]);
  });
});
