import { describe, expect, it } from "vitest";
import {
  ROOF,
  peakRise,
  riseAt,
  wingRoofs,
  wingsOf,
} from "../../scripts/buildings/roofs.mjs";

// The pitched roofs fitted to the footprints past the council's models
// (scripts/buildings/fit_roofs.mjs, built by build_tiles.mjs): how a plan is
// read as wings, and the planes each wing's roof is made of.

type Ring = [number, number][];

interface Wing {
  poly: Ring;
  rect?: { L: number; W: number };
  flat?: boolean;
}

/** The plan's wings, typed: roofs.mjs is plain JavaScript. */
function wingsIn(ring: Ring) {
  // SAFETY: wingsOf returns { kind, wings }, each wing a polygon with, for a
  // rectangle, its rect, and `flat` on those roofed at the eaves.
  const { kind, wings } = wingsOf(ring) as { kind: string; wings: Wing[] };

  return { kind, wings };
}

/** A 12 × 6 m rectangle, anticlockwise from its south-west corner. */
const RECT: Ring = [
  [0, 0],
  [12, 0],
  [12, 6],
  [0, 6],
];

/** An L: 12 × 6 along the bottom, 6 × 6 more up the left. */
const L: Ring = [
  [0, 0],
  [12, 0],
  [12, 6],
  [6, 6],
  [6, 12],
  [0, 12],
];

/** Highest corner of each triangle's plane, and the triangles' plan area. */
function summary(soup: number[]) {
  let top = -Infinity;
  let area = 0;

  for (let i = 0; i < soup.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = soup.slice(i, i + 9);
    top = Math.max(top, az, bz, cz);
    area += ((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2;
  }

  return { top, area };
}

describe("wingsOf", () => {
  it("takes a rectangle as one rectangular wing, long way along", () => {
    const { kind, wings } = wingsIn(RECT);

    expect(kind).toBe("convex");
    expect(wings).toHaveLength(1);
    expect(wings[0].rect?.L).toBeCloseTo(6);
    expect(wings[0].rect?.W).toBeCloseTo(3);
  });

  it("reads an L as two overlapping wings that cover it", () => {
    const { kind, wings } = wingsIn(L);

    expect(kind).toBe("square");
    expect(wings.filter((w) => !w.flat)).toHaveLength(2);

    for (const [x, y] of [
      [1, 1],
      [11, 5],
      [1, 11],
      [5, 7],
    ]) {
      expect(riseAt(wings, ROOF.hip, x, y)).not.toBeNull();
    }

    expect(riseAt(wings, ROOF.hip, 9, 9)).toBeNull();
  });

  it("roofs a small step in the wall flat, at the eaves", () => {
    // The rectangle with a 1 m deep, 3 m wide porch out of its north side.
    const porch: Ring = [
      [0, 0],
      [12, 0],
      [12, 6],
      [8, 6],
      [8, 7],
      [5, 7],
      [5, 6],
      [0, 6],
    ];

    const { wings } = wingsIn(porch);

    expect(wings.some((w) => w.flat)).toBe(true);
    expect(riseAt(wings, ROOF.hip, 6.5, 6.5)).toBe(0);
  });

  it("leaves a curved or skewed plan to a flat or single-pitch roof", () => {
    const skewed: Ring = [
      [0, 0],
      [10, 0],
      [16, 8],
      [8, 4],
      [0, 8],
    ];

    expect(wingsIn(skewed).kind).toBe("none");
  });
});

describe("wingRoofs", () => {
  it("hips a rectangle up to half its width times the slope", () => {
    const { wings } = wingsIn(RECT);
    const { top, area } = summary(wingRoofs(wings, ROOF.hip, 3, 0.5));

    expect(top).toBeCloseTo(3 + 3 * 0.5);
    expect(area).toBeCloseTo(72);
    expect(peakRise(wings, ROOF.hip)).toBeCloseTo(3);
  });

  it("gables a rectangle with its ridge along the long way", () => {
    const { wings } = wingsIn(RECT);
    const soup = wingRoofs(wings, ROOF.gable, 3, 0.5);
    const { top, area } = summary(soup);

    expect(top).toBeCloseTo(4.5);
    expect(area).toBeCloseTo(72);

    // The ridge runs the full length: at both ends, mid-width, it's at the top.
    const ridge: number[] = [];

    for (let i = 0; i < soup.length; i += 3) {
      if (Math.abs(soup[i + 1] - 3) < 1e-6) ridge.push(soup[i]);
    }

    expect(Math.min(...ridge)).toBeCloseTo(0);
    expect(Math.max(...ridge)).toBeCloseTo(12);
  });

  it("winds every face anticlockwise from above", () => {
    for (const type of [ROOF.hip, ROOF.gable]) {
      const soup = wingRoofs(wingsIn(L).wings, type, 3, 0.6);

      for (let i = 0; i < soup.length; i += 9) {
        const [ax, ay, , bx, by, , cx, cy] = soup.slice(i, i + 9);

        expect((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)).toBeGreaterThan(
          -1e-9
        );
      }
    }
  });
});
