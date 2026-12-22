import { Vector3 } from "three/webgpu";
import { expect, it } from "vitest";
import { SPILL_REACH } from "../../src/components/scene/air/localLights";
import type { DrawNode } from "../../src/components/scene/terrain/quadtree";
import {
  ALL,
  DARK,
  NEAR,
  splitLit,
} from "../../src/components/scene/terrain/lit";

const patch = (originX: number, originZ: number, size = 100): DrawNode => ({
  originX,
  originZ,
  size,
  level: 6,
  slot: 0,
  u0: 0,
  v0: 0,
  uvScale: 0.25,
});

const eye = new Vector3(0, 80, 0);
const under = patch(-50, -50);
const around = patch(-2000, -2000, 4000);
const inside = patch(SPILL_REACH - 1, 0);
const outside = patch(SPILL_REACH, 0);
const corner = patch(-100 - SPILL_REACH * 0.8, -100 - SPILL_REACH * 0.8);
const selected = [under, around, inside, outside, corner];

const split = (shining: number) => {
  const ground = [...selected];
  // Left from the frame before.
  const lit = [outside];
  splitLit(shining, eye, ground, lit);

  return { ground, lit };
};

it("shades ground for lamps only as far off as they reach", () => {
  expect(split(NEAR)).toEqual({
    ground: [outside, corner],
    lit: [under, around, inside],
  });
});

it("has none of it by day, and all of it under an earthquake's circle", () => {
  expect(split(DARK)).toEqual({ ground: selected, lit: [] });
  expect(split(ALL)).toEqual({ ground: [], lit: selected });
});
