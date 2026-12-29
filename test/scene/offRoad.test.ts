import { expect, it } from "vitest";
import { offRoad, type Point } from "../../scripts/details/offRoad";

/** A road running east, between these two z's. */
const road = (from: number, to: number) => (_: number, z: number) =>
  z > from && z < to;

const across = (z0: number, z1: number): Point[] => [
  [0, z0, 0],
  [0, z1, 0],
];

const along = (z: number): Point[] => [
  [0, z, 0],
  [4, z, 0],
  [8, z, 0],
  [12, z, 0],
];

it("leaves a fence that's on no road alone", () => {
  expect(offRoad(along(-1), road(0, 8))).toBeNull();
});

it("cuts a fence where it crosses a road", () => {
  const [before, after, ...more] = offRoad(across(-6, 14), road(0, 8))!;
  expect(more).toEqual([]);
  expect(before[0][1]).toBe(-6);
  expect(before.at(-1)![1]).toBeCloseTo(0, 0);
  expect(before.at(-1)![1]).toBeLessThanOrEqual(0);
  expect(after[0][1]).toBeGreaterThanOrEqual(8);
  expect(after.at(-1)![1]).toBe(14);
});

it("moves one that runs just inside the edge out to it", () => {
  const [line, ...more] = offRoad(along(1), road(0, 8))!;
  expect(more).toEqual([]);
  expect(line).toHaveLength(4);

  for (const [, z] of line) {
    expect(z).toBeLessThan(0);
    expect(z).toBeGreaterThan(-1);
  }
});

it("drops one down the middle of a road", () => {
  expect(offRoad(along(4), road(0, 8))).toEqual([]);
});

it("doesn't keep a stub", () => {
  expect(offRoad(across(-0.8, 7), road(0, 8))).toEqual([]);
});
