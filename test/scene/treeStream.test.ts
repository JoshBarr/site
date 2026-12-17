import { describe, expect, it } from "vitest";
import { replayStream, type Recording } from "../../scripts/perf/treeStream";
import { TreeIndex } from "../../src/components/scene/trees/manifest";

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
