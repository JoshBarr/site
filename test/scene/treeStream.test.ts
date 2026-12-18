import { describe, expect, it } from "vitest";
import { replayStream, type Recording } from "../../scripts/perf/treeStream";
import { TreeIndex } from "../../src/components/scene/trees/manifest";
import { Demand, Layer } from "../../src/components/scene/world/residency";
import {
  createTreeAhead,
  projectedTrees,
} from "../../src/components/scene/trees/ahead";

const index = new TreeIndex({
  attribution: "",
  version: "abc",
  origin: [0, 0],
  rootSize: 8192,
  level: 3,
  encoding: {
    ground: { scale: 1, offset: 0 },
    heightStep: 1,
    radiusStep: 1,
  },
  bands: [0.1, 0.25, 0.5, 1],
  roadExclusions: { "4/3": [0, 26] },
  tiles: [
    [4, 3, 100, 0, 0, 10],
    [5, 3, 100, 0, 0, 10],
  ],
});

function live(cap = 200, slots = 6) {
  const state = {
    resident: new Map<string, { bands: number; data: Uint16Array }>(),
    failed: new Set<string>(),
    failedBackground: new Set<string>(),
    inFlight: new Set<string>(),
    background: new Set<string>(),
    queued: 0,
    loadedTrees: 0,
  };

  const stream = createTreeAhead(
    index,
    state,
    { full: 2500, most: 20000, cap },
    slots
  );

  const [pose] = trace([]).samples;
  const start = () => stream.prepare(pose, pose);

  return { state, stream, start, pose };
}

describe("preparing the next tree view", () => {
  it("serves the current view first and leaves space for a cut", () => {
    const { state, start } = live(200, 2);
    state.queued = 1;
    expect(start()).toBeNull();
    state.queued = 0;
    state.inFlight.add("4/3");
    expect(start()).toBeNull();
    state.inFlight.clear();
    state.failedBackground.add("4/3");
    const first = start()!;
    expect(first.tile.key).toBe("5/3");
    expect(first.bands).toBe(0);
    expect(start()).toBeNull();
    expect(state.failed.size).toBe(0);
  });

  it("counts both packed bands and pending foreground reads against the reserve", () => {
    const { state, stream, start } = live(62);
    // Reserve leaves room for 49 records. Each packed tile can bring 25.
    state.inFlight.add("5/3");
    expect(start()).toBeNull();
    state.inFlight.clear();
    const first = start()!;
    state.inFlight.add(first.tile.key);
    expect(stream.accept(first, false)).toBe(true);
    state.inFlight.add("5/3");
    expect(stream.accept(first, false)).toBe(false);
    stream.finish(first);
    state.inFlight.clear();
    expect(start()).not.toBeNull();
  });

  it("promotes the same waiting arrival only when the extra density is needed", () => {
    const { state, stream, start, pose } = live();
    state.resident.set("4/3", { bands: 2, data: new Uint16Array(24 * 4) });
    state.loadedTrees = 24;
    state.failed.add("5/3");
    const queued = start()!;
    state.inFlight.add(queued.tile.key);
    const [current] = projectedTrees(index)(pose, pose, state);
    expect(current.request).toBe(false);
    expect(queued.bands).toBe(2);
    expect(stream.foreground({ ...current, camera: 24 })).toBe(false);
    expect(queued.claim.demand).toBe(Demand.Preload);
    expect(queued.claim.priority).toBeGreaterThan(current.priority);
    expect(stream.foreground(current)).toBe(true);
    expect(queued.claim).toBe(current);
    expect(queued.claim.demand).toBe(Demand.Detail);
    // The cut and pressure guards only apply to unpromoted work.
    state.loadedTrees = 200;
    expect(stream.accept(queued, true)).toBe(true);
  });

  it("discards a stale result on a cut, map switch or withdrawn forecast", () => {
    const { stream, start, pose } = live();
    const first = start()!;
    expect(stream.accept(first, true)).toBe(false);
    stream.prepare(null, pose);
    expect(stream.accept(first, false)).toBe(false);
    stream.finish(first);
    const second = start()!;
    expect(stream.accept(second, false)).toBe(true);
  });
});

function trace(...views: number[][]): Recording {
  return {
    samples: views.map((_, i) => ({
      time: i / 10,
      eye: [1024, 10, 0],
      rotation: [0, 0, 0, 1],
      fov: 50,
      near: 1,
      far: 20000,
      aspect: 1,
    })),
    stream: {
      version: "abc",
      delay: 150,
      cap: 200,
      slots: 6,
      full: 2500,
      most: 20000,
      initial: [],
      packed: [],
      jobs: [],
      views,
      final: 0,
      frames: views.map((_, view) => ({
        view,
        ms: 2,
        bytes: 1024,
        otherCount: 0,
        otherBytes: 0,
        otherMs: 0,
        blocked: false,
      })),
    },
  };
}

const left = [0, 24, 1],
  right = [1, 25, 2];

const both = [...left, ...right];

describe("replaying the tree stream", () => {
  it("honours pressure pauses and reloads released tiles and packed pages", () => {
    const t = trace([], left, left, left);
    t.stream.initial.push(["4/3", 2, -1, 24]);
    t.stream.packed.push("pages/abc/1_0.bin");
    t.stream.frames[0].droppedTiles = [0];
    t.stream.frames[0].droppedPages = ["pages/abc/1_0.bin"];
    expect(replayStream(index, t).run("current")).toMatchObject({
      requests: 1,
      evictions: 1,
      timeline: [0, 24, 24, 0],
    });

    const p = trace([], left, left, left);
    p.samples[0].planned = [p.samples[1], p.samples[1], p.samples[1]];
    p.stream.frames[0].paused = true;
    expect(replayStream(index, p).run("install").prepared).toBe(0);
  });

  it("only borrows a recorded spare slot for an already available packed page", () => {
    const t = trace(both, both, both);
    const s = t.stream;
    s.slots = 1;
    s.frames[0].borrowed = [1];
    // With a cold pack the second tile waits for the regular slot.
    expect(replayStream(index, t).run("current").timeline).toEqual([
      49, 49, 25,
    ]);
    s.packed.push("pages/abc/1_0.bin");
    expect(replayStream(index, t).run("current").timeline).toEqual([49, 0, 0]);
    delete s.frames[0].borrowed;
    expect(replayStream(index, t).run("current").timeline).toEqual([49, 25, 0]);
  });

  it("replays a tree refinement in spare room while terrain is still queued", () => {
    const more = [0, 48, 1];
    const t = trace(more, more, more, more);
    const s = t.stream;
    s.byLayer = false;
    s.initial.push(["4/3", 2, -1, 24]);
    s.frames[2].blocked = true;
    s.frames[2].others = [1, 2].map((priority) => ({
      rank: Layer.Terrain,
      bytes: 600,
      cost: 0.1,
      claims: [{ demand: Demand.Detail, priority }],
    }));
    const { run } = replayStream(index, t);
    expect(run("current").timeline).toEqual([24, 24, 0, 0]);
  });

  it("observes a recorded cut and the next claim for an already decoded page", () => {
    const t = trace(left, left, left, left, left);
    const s = t.stream;
    s.byLayer = false;
    s.frames[2].cut = true;
    s.frames[2].others = [
      {
        rank: Layer.Terrain,
        bytes: 1024,
        cost: 0.1,
        claims: [
          { demand: Demand.Coverage, priority: 1 },
          { demand: Demand.Preload, priority: 1 },
        ],
      },
    ];
    const { run } = replayStream(index, t);
    expect(run("current").timeline).toEqual([24, 24, 24, 0, 0]);
  });

  it("shares a packed transfer, retains two install slots and reproduces a blocked frame", () => {
    const t = trace(both, both, both, both, both, both);
    const s = t.stream;
    s.frames[2].blocked = true;
    // The queue admits its first arrival even if it alone exceeds the budget.
    s.frames[3].bytes = 100;
    s.final = 49;
    s.jobs = [0, 1].map((id) => ({
      id,
      band: 0,
      start: 0,
      ready: 2,
      install: 3 + id,
      ms: 150,
      cost: 0.2,
      bytes: 200,
    }));
    const { run } = replayStream(index, t);
    const result = run("current");
    expect(result).toMatchObject({
      lateRecords: 49,
      requests: 1,
      bytes: 400,
      reads: 2,
      uploads: 400,
      final: 49,
      pending: 0,
      timeline: [49, 49, 49, 25, 0, 0],
    });
    expect(result.missing).toBeCloseTo(17200);
    expect(run("observed").timeline).toEqual(result.timeline);
    expect(run("current")).toEqual(result);
  });

  it("observes discarded reads without charging an installation or filling the tile", () => {
    const t = trace([], [], left, left);
    t.stream.ahead = true;
    t.stream.jobs.push({
      id: 0,
      band: 0,
      start: 0,
      ready: 1,
      install: 1,
      early: true,
      installed: false,
      ms: 100,
      cost: 0,
      bytes: 200,
    });
    const { run } = replayStream(index, t);
    expect(run("observed")).toMatchObject({
      requests: 1,
      pending: 0,
      lateRecords: 0,
      uploads: 0,
      final: 0,
      timeline: [0, 0, 24, 24],
    });
    expect(() => run("current")).toThrow("camera-only");
  });

  it("respects remaining bytes and time after other layers and charges relocation before road clearing", () => {
    const full = [0, 100, 1];
    const t = trace(full, full, full, full, full, full, full);
    const s = t.stream;
    s.initial.push(["4/3", 2, -1, 24]);
    Object.assign(s.frames[2], { otherCount: 1, otherMs: 2 });
    Object.assign(s.frames[3], { otherCount: 1, otherBytes: 633 });
    const result = replayStream(index, t).run("current");
    expect(result).toMatchObject({
      reads: 2,
      bytes: 600,
      uploads: 392 + 784,
      final: 98,
      timeline: [74, 74, 74, 74, 50, 50, 0],
    });
  });

  it("retains warm pages across whole-tile eviction without evicting current demand", () => {
    const t = trace(right, right, both, both);
    t.stream.initial.push(["4/3", 2, -1, 24]);
    t.stream.packed.push("pages/abc/1_0.bin");
    t.stream.cap = 25;
    const result = replayStream(index, t).run("current");
    expect(result).toMatchObject({
      bytes: 0,
      evictions: 1,
      final: 49,
      timeline: [25, 0, 24, 0],
    });
  });

  it("distinguishes prefetch, warm-page installation and bringing in a future view", () => {
    const t = trace([], [], left, left, left);
    const start = t.samples[0];
    start.planned = [start, start, start].map(({ eye, rotation, fov }) => ({
      eye,
      rotation,
      fov,
    }));
    const { run } = replayStream(index, t);
    expect(run("current").timeline).toEqual([0, 0, 24, 24, 0]);
    expect(run("fetch").timeline).toEqual([0, 0, 24, 0, 0]);
    expect(run("install")).toMatchObject({
      lateRecords: 0,
      requests: 1,
      prepared: 400,
      reads: 1,
      uploads: 200,
      timeline: [0, 0, 0, 0, 0],
    });
    expect(run("warm").timeline).toEqual(run("current").timeline);
    t.stream.packed.push("pages/abc/1_0.bin");
    expect(replayStream(index, t).run("warm")).toMatchObject({
      requests: 0,
      timeline: [0, 0, 0, 0, 0],
    });
  });

  it("reserves a free slot, limits early installation and promotes an in-flight read on demand", () => {
    const t = trace([], left, left, left);
    t.samples[0].planned = [t.samples[1], t.samples[1], t.samples[1]];
    t.stream.cap = 24;
    const { run } = replayStream(index, t);
    expect(run("guarded").prepared).toBe(0);
    expect(run("install")).toMatchObject({
      prepared: 400,
      reads: 1,
      timeline: [0, 24, 0, 0],
    });
    expect(run("fetch").timeline).toEqual([0, 24, 0, 0]);
    t.stream.slots = 1;
    expect(replayStream(index, t).run("install").prepared).toBe(0);
  });

  it("rejects incompatible captures", () => {
    const t = trace([], []);
    t.stream.initial.push(["4/3", 2, 0, 25]);
    expect(() => replayStream(index, t).run("current")).toThrow("prefix");
    t.stream.version = "stale";
    expect(() => replayStream(index, t)).toThrow("version");
  });
});
