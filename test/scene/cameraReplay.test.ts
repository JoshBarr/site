import { describe, expect, it } from "vitest";
import {
  overlap,
  poseError,
  replay,
  treeDemand,
} from "../../scripts/perf/cameraReplay";
import { TreeIndex } from "../../src/components/scene/trees/manifest";
import {
  createPredictor,
  type ViewSample,
} from "../../src/components/scene/world/prediction";

const frame = (time: number): ViewSample => ({
  time,
  eye: [time * 10, 10, 0],
  rotation: [0, 0, 0, 1],
  fov: 50,
  aspect: 1,
  near: 1,
  far: 20000,
});

describe("comparing a camera forecast with its later view", () => {
  it("interpolates irregular frames, never using later poses as predictor inputs", () => {
    const trace = [0, 0.1, 0.2, 0.3, 0.4].map(frame);
    const rows = [...replay(trace)];
    expect(rows).toHaveLength(2);
    expect(rows[0].actual?.eye[0]).toBeCloseTo(2.5);
    expect(rows[1].actual?.eye[0]).toBeCloseTo(3.5);
    trace[4].eye[0] = 1000;
    const changed = [...replay(trace)];
    expect(changed[1].forecast).toEqual(rows[1].forecast);
    expect(changed[1].actual).not.toEqual(rows[1].actual);
  });

  it("excludes comparisons across cuts, pauses and seeks, including the first post-cut sample", () => {
    const trace = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 1, 1.1, 1.2, 1.3].map(
      frame
    );

    trace[3].change = "cut";
    trace[9].change = "seek";
    const rows = [...replay(trace)].filter((r) => r.ahead === 0.25);
    expect(rows.flatMap((r) => (r.actual ? [r.i] : []))).toEqual([3]);
    expect(rows[3].forecast.planned.source).toBe("hold");
    expect(() => [...replay([frame(0), frame(0)])]).toThrow("increasing");
  });

  it("measures lens, orientation and position separately", () => {
    const error = poseError(frame(0), {
      ...frame(1),
      rotation: [0, 1, 0, 0],
      fov: 25,
    });

    expect(error).toEqual({ metres: 10, degrees: 180, fov: 25 });
  });

  it("keeps zoom on the requested side of a moving target", () => {
    const predict = createPredictor();

    for (let i = 0; i < 4; i++) {
      predict({
        ...frame(i / 10),
        eye: [i, 10, 100 - i * 10],
        pivot: [i, 10, 0],
      });
    }

    const view = predict({
      ...frame(0.4),
      eye: [4, 10, 60],
      pivot: [4, 10, 0],
      dollyTo: 30,
    })[2];

    expect(view.source).toBe("dolly");
    expect(view.eye[2]).toBeCloseTo(30);
    expect(view.eye[0]).toBeGreaterThan(4);
  });
});

describe("potential incremental tree demand", () => {
  it("shares prefix and intermediate pages and keeps the densest files independent", () => {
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
      tiles: [
        [4, 3, 100, 0, 0, 10],
        [5, 3, 100, 0, 0, 10],
      ],
    });

    const pages = treeDemand(index);
    const now = frame(0);
    now.eye = [1024, 10, 0];
    const front = pages(now, now);
    expect([...front.values()].sort((a, b) => a - b)).toEqual([
      400, 400, 400, 400,
    ]);

    expect(front.has("pages/abc/2/2_1.bin")).toBe(true);

    const away = pages(
      { ...now, rotation: [0, 1, 0, 0], eye: [1024, 10, 100] },
      now
    );

    expect(away.size).toBe(0);
    expect(pages(now, now)).toEqual(front);
  });

  it("discounts current pages and weights useful, missed and wasted work by bytes", () => {
    const now = new Map([["existing", 1000]]);
    const actual = new Map([...now, ["hit", 70], ["miss", 50]]);
    const guess = new Map([...now, ["hit", 70], ["waste", 15]]);
    expect(overlap(now, actual, guess)).toEqual({
      useful: 70,
      needed: 120,
      proposed: 85,
    });
  });
});
