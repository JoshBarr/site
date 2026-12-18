import { describe, expect, it } from "vitest";
import {
  failures,
  grade,
  recommendation,
  tolerances,
} from "../../scripts/assets/lodGrade.mjs";
import {
  compareLOD,
  cutsFor,
  type Capture,
} from "../../scripts/assets/lodScore";
import {
  previewAngle,
  type PreviewModel,
} from "../../src/components/scene/models/preview";

const side = 16;

function capture(
  points: number[],
  tone = 0,
  opacity = 255,
  light?: number
): Capture {
  const black = new Uint8Array(side * side * 4);
  const white = new Uint8Array(black.length).fill(255);

  const emission =
    light === undefined ? undefined : new Uint8Array(black.length);

  for (const i of points) {
    const value = Math.round((tone * opacity) / 255);
    black.fill(value, i * 4, i * 4 + 3);
    white.fill(value + 255 - opacity, i * 4, i * 4 + 3);

    if (emission) emission.fill(light!, i * 4, i * 4 + 3);
  }

  return { black, white, emission };
}

const dot = side * 2 + 3;

describe("LOD image comparison", () => {
  it("recovers a partial sample even on black and white paint", () => {
    const a = capture([dot], 0, 128);
    const b = capture([dot], 255, 128);
    const { metrics } = compareLOD(a, b, side, 1);
    expect(metrics.area).toBeCloseTo(128 / 255);
    expect(metrics.colour).toBeCloseTo(1);
    expect(metrics.coverage).toBeCloseTo(0);
    expect(failures(metrics)).toEqual(["colour"]);
    expect(failures(compareLOD(a, a, side, 1).metrics)).toEqual([]);
  });

  it("keeps uncovered paper out of the colour error", () => {
    const a = capture([dot], 255);
    const b = capture([dot], 255, 64);
    const { metrics, diff } = compareLOD(a, b, side, 1);
    expect(metrics.colour).toBeCloseTo(0);
    expect(metrics.lost).toBeCloseTo(1 - 64 / 255);
    expect(metrics.gained).toBeCloseTo(0);
    expect(diff[4 * dot]).toBe(191);
  });

  it("measures area and Euclidean displacement in CSS pixels", () => {
    const a = capture([dot]);
    const b = capture([dot + 4 * side + 3]);
    const { metrics } = compareLOD(a, b, side, 2);
    expect(metrics).toMatchObject({
      area: 0.25,
      edge95: 2.5,
      edgeMax: 2.5,
      lost: 1,
      gained: 1,
      coverage: 1,
    });
  });

  it("flags a small detached detail in either direction even when p95 passes", () => {
    const body = Array.from(
      { length: 24 },
      (_, i) => dot + (i % 12) + Math.floor(i / 12) * side
    );

    const a = capture(body);
    const b = capture([...body, dot + 5 * side]);

    for (const [fine, coarse] of [
      [a, b],
      [b, a],
    ]) {
      const { metrics } = compareLOD(fine, coarse, side, 1);
      expect(metrics.edge95).toBe(0);
      expect(metrics.edgeMax).toBe(4);
      expect(failures(metrics)).toEqual(["edgeMax"]);
    }
  });

  it("separates missing emission, added emission and no signal", () => {
    const a = capture([dot], 10, 255, 255);
    const b = capture([dot], 10, 255, 0);
    const { metrics } = compareLOD(a, b, side, 1);
    expect(metrics.lostLight).toBe(1);
    expect(failures(metrics)).toEqual(["emission"]);
    expect(compareLOD(b, a, side, 1).metrics.lostLight).toBe(0);
    expect(compareLOD(b, b, side, 1).metrics.emission).toBeNull();
    expect(compareLOD(a, a, side, 1).metrics.emission).toBe(0);
    expect(() => compareLOD(a, capture([dot]), side, 1)).toThrow(/emission/);
  });

  it("rejects clipped, empty, inconsistent and malformed readbacks", () => {
    const a = capture([dot]);
    expect(() => compareLOD(a, capture([0]), side, 1)).toThrow(/Clipped/);
    expect(() => compareLOD(a, capture([]), side, 1)).toThrow(/No silhouette/);
    expect(() => compareLOD(a, a, side - 1, 1)).toThrow(/readback/);
    a.white[dot * 4] = 80;
    expect(() => compareLOD(a, a, side, 1)).toThrow(/Unstable/);
  });
});

describe("LOD sweep", () => {
  const model: PreviewModel = {
    name: "Example",
    reference: "example",
    length: 10,
    centre: 0,
    width: 1,
    scale: 1,
    thresholds: [8, 32],
    build() {
      throw Error("No draws expected");
    },
  };

  it("uses adjacent declared levels, including skipped mesh tiers, and excludes culls", () => {
    expect(
      cutsFor({ ...model, levels: ["Close", "Medium", "Far"] }, 800)
    ).toEqual([
      { fine: "Medium", coarse: "Far", start: 8, end: 8 },
      { fine: "Close", coarse: "Medium", start: 32, end: 32 },
    ]);
    expect(cutsFor({ ...model, plant: true }, 800)).toEqual([
      { fine: "Close", coarse: "Far", start: 32, end: 32 },
    ]);
    expect(() => cutsFor(model, 800)).toThrow(/Ambiguous/);
  });

  it("merges contiguous samples of the same fade and respects the reference lens", () => {
    const item: PreviewModel = {
      ...model,
      thresholds: (angle) =>
        [100, 80, 60, 30].map((metres) => model.length / (metres * angle)),
      overlap: (d) => (d > 60 ? ["Low", "Far"] : ["Low"]),
    };

    const [cut] = cutsFor(item, 800);
    expect(cut).toMatchObject({ fine: "Low", coarse: "Far" });
    expect(cut.start).toBeCloseTo(model.length / (100 * previewAngle(800)));
    expect(cut.end).toBeCloseTo(model.length / (60 * previewAngle(800)));
  });

  it("regrades all angles without changing observations or daylight results", () => {
    const input = {
      samples: [
        {
          pixels: 12,
          cases: [
            { metrics: { emission: null } },
            { metrics: { emission: 0.45 } },
          ],
        },
      ],
    };

    const original = grade(input, tolerances);
    const adjusted = grade(original, { ...tolerances, emission: 0.5 });
    expect(original.samples[0].failed).toEqual(["emission"]);
    expect(original.largest).toBeNull();
    expect(original.daylight.largest).toBe(12);
    expect(adjusted.largest).toBe(12);
    expect(adjusted.samples[0].cases[1].metrics.emission).toBe(0.45);
    expect(input.samples[0]).not.toHaveProperty("failed");
  });

  it("only supports a consecutive run from the smallest tested size", () => {
    const a = capture([dot]);
    const { metrics } = compareLOD(a, a, side, 1);

    const pass = {
      pixels: 6,
      failed: failures({ ...metrics, edge95: tolerances.edge95 }),
    };

    const fail = { pixels: 8, failed: failures({ ...metrics, edge95: 1 }) };
    expect(recommendation([pass, fail, { ...pass, pixels: 10 }])).toEqual({
      largest: 6,
      firstFailure: 8,
    });
    expect(recommendation([fail]).largest).toBeNull();
    expect(recommendation([pass]).firstFailure).toBeNull();
  });
});
