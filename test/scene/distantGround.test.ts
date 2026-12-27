import { Vector3 } from "three/webgpu";
import { expect, it } from "vitest";
import { splitDistant } from "../../src/components/scene/terrain/distant";
import type { DrawNode } from "../../src/components/scene/terrain/quadtree";

const patch = (originX: number, originZ: number): DrawNode => ({
  originX,
  originZ,
  size: 100,
  level: 6,
  slot: 0,
  u0: 0,
  v0: 0,
  uvScale: 0.25,
});

const eye = new Vector3(0, 80, 0);
const REACH = 900;

it("takes only patches with none of their ground close by", () => {
  const under = patch(-50, -50);
  const across = patch(REACH - 1, 0);
  const past = patch(REACH + 1, 0);
  const west = patch(-REACH - 101, 0);
  const corner = patch(700, 700);
  const ground = [under, across, past, west, corner];
  // Left from the frame before.
  const distant = [under];

  splitDistant(eye, REACH, ground, distant);
  expect(ground).toEqual([under, across]);
  expect(distant).toEqual([past, west, corner]);

  splitDistant(eye, Infinity, ground, distant);
  expect(ground).toEqual([under, across]);
  expect(distant).toEqual([]);
});
