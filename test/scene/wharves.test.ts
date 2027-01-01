import { describe, expect, it } from "vitest";
import { wharfGround } from "../../scripts/cities/wellington/terrain";
import {
  offQuay,
  type Plan,
  QUAYS,
} from "../../src/components/scene/port/wharfPlan";

// The ground under and beside the wharves, which the terrain bake sets from
// their traced edges: none may stand out of the sea in front of the piles.

describe("offQuay", () => {
  // North, then east: the water's to the west, then to the north.
  const path: Plan[] = [
    [0, 0],
    [0, 10],
    [10, 10],
  ];

  it("is positive over the water and negative under the deck", () => {
    expect(offQuay(path, [-2, 5])).toBeCloseTo(2);
    expect(offQuay(path, [2, 5])).toBeCloseTo(-2);
    expect(offQuay(path, [5, 13])).toBeCloseTo(3);
  });

  it("goes round a corner", () => {
    expect(offQuay(path, [-3, 14])).toBeCloseTo(5);
    expect(offQuay(path, [1, 8])).toBeCloseTo(-1);
  });

  it("stops at either end", () => {
    expect(offQuay(path, [-2, -1])).toBeNull();
    expect(offQuay(path, [11, 12])).toBeNull();
  });
});

describe("the ground at a wharf", () => {
  /** Places along Clyde Quay Wharf's edges, some way off them. */
  const along = (off: number) =>
    QUAYS.clyde.slice(0, 2).flatMap(({ path }) =>
      path.slice(1).flatMap(([c, d], i): Plan[] => {
        const [a, b] = path[i];
        const long = Math.hypot(c - a, d - b);
        const [e, n] = [-(d - b) / long, (c - a) / long];

        return [0.3, 0.5, 0.7].map((t) => [
          a + t * (c - a) + e * off,
          b + t * (d - b) + n * off,
        ]);
      })
    );

  it("is the sea floor in front of the piles, whatever the survey has", () => {
    for (const at of along(1))
      for (const ground of [0.9, 3]) expect(wharfGround(at, ground)).toBe(-3);
  });

  it("is just under the deck behind them, where the survey has water", () => {
    for (const at of along(-3)) expect(wharfGround(at, 0)).toBeCloseTo(2.71);
  });

  it("only ever rises for grading the streets", () => {
    for (const off of [-4, -1, 1, 4])
      for (const at of along(off))
        expect(wharfGround(at, 0.5, true)).toBeGreaterThanOrEqual(0.5);

    for (const at of along(-1))
      expect(wharfGround(at, 0, true)).toBeCloseTo(2.71);
  });

  it("is left alone away from the wharves", () => {
    expect(wharfGround([400, -700], 4.2)).toBe(4.2);
    expect(wharfGround([700, 100], -6)).toBe(-6);
  });

  it("is left alone where rocks or a beach stand against a wall", () => {
    const banks = Object.values(QUAYS)
      .flat()
      .filter(({ bank }) => bank);

    expect(banks.length).toBeGreaterThan(0);

    for (const { path } of banks) {
      const [[a, b], [c, d]] = path;
      const long = Math.hypot(c - a, d - b);

      const out: Plan = [
        (a + c) / 2 - (2 * (d - b)) / long,
        (b + d) / 2 + (2 * (c - a)) / long,
      ];

      expect(offQuay(path, out)).toBeCloseTo(2);
      expect(wharfGround(out, 0.8)).toBe(0.8);
    }
  });
});
