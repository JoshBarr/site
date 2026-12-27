import { expect, it } from "vitest";
import { createFloodlights } from "../../src/components/scene/buildings/floodlights";

// Which of a tile's blocks need the shader that has a landmark's lights in it.

/** Texels of 2 m from (100, -50), with one lit: 106 to 108 m, -46 to -44. */
const lights = createFloodlights({
  x0: 100,
  z0: -50,
  width: 8,
  height: 6,
  texel: 2,
  tiles: { "7/1/2": ["town hall"] },
  runs: [2 * 8 + 3, 2 * 8 + 4, 0x01020304],
});

/** A block over this ground, m: [west, east], [north, south]. */
const touched = ([west, east]: number[], [north, south]: number[]) =>
  lights.touching(Float32Array.from([west, 0, north, east, 50, south]))[0];

it("finds the blocks a landmark's lights are on", () => {
  expect(touched([106.5, 107], [-45.5, -45])).toBe(1);
  // All of the map and more, and a sliver that crosses it.
  expect(touched([-4000, 4000], [-4000, 4000])).toBe(1);
  expect(touched([-4000, 4000], [-45.2, -45.1])).toBe(1);
});

it("leaves out those they aren't, but for a texel's width round them", () => {
  expect(touched([108.5, 109], [-45.5, -45])).toBe(1);
  expect(touched([110.5, 113], [-45.5, -45])).toBe(0);
  expect(touched([106.5, 107], [-41.5, -39])).toBe(0);
  // Off the map on every side.
  expect(touched([20, 90], [-45.5, -45])).toBe(0);
  expect(touched([900, 990], [-45.5, -45])).toBe(0);
  expect(touched([106.5, 107], [-900, -800])).toBe(0);
  expect(touched([106.5, 107], [800, 900])).toBe(0);
});

it("answers for every block, in order", () => {
  const near = [106, 0, -46, 107, 9, -45];
  const far = [900, 0, 900, 950, 9, 950];

  expect([
    ...lights.touching(Float32Array.from([...far, ...near, ...far])),
  ]).toEqual([0, 1, 0]);

  // SAFETY: only its key is looked at.
  const tile = (key: string) =>
    ({ key }) as Parameters<typeof lights.within>[0];

  expect(lights.within(tile("7/1/2"))).toBe(true);
  expect(lights.within(tile("7/1/3"))).toBe(false);
});
