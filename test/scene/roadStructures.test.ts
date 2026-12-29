import { expect, it } from "vitest";
import { clearRoadStructures } from "../../scripts/cities/wellington/roadClearance";
import { EXTRA_SIZE } from "../../src/components/scene/buildings/decode";

/** Flat rectangles, a seed each: x and z from and to. */
function city(models: [seed: number, ...box: number[]][]) {
  const position: number[] = [];
  const extra: number[] = [];
  const index: number[] = [];

  for (const [seed, x0, z0, x1, z1] of models) {
    const first = position.length / 3;
    position.push(x0, 5, z0, x1, 5, z0, x1, 5, z1, x0, 5, z1);

    for (let i = 0; i < 4; i++)
      extra.push(
        ...Array.from({ length: EXTRA_SIZE }, (_, k) => +(k === 1) * seed)
      );
    index.push(...[0, 1, 2, 0, 2, 3].map((i) => first + i));
  }

  return {
    position: new Float32Array(position),
    extra: new Uint16Array(extra),
    index: new Uint32Array(index),
    blocks: undefined,
  };
}

const BRIDGE = [100, 100, 160, 120];

it("leaves out the council's model of a bridge, and nothing by it", () => {
  const data = city([
    [7, 100.2, 100, 160, 119.8],
    [8, 120, 105, 130, 112],
    [9, 170, 100, 190, 120],
  ]);

  const theirs = clearRoadStructures(data, [BRIDGE]);
  expect([...data.index]).toEqual([4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]);

  // The lamps in it go too, but not a neighbour's with the same seed.
  expect(theirs(7, 130, 110)).toBe(true);
  expect(theirs(8, 125, 108)).toBe(false);
  expect(theirs(7, 300, 110)).toBe(false);
});

it("knows it by a simpler outline from further off", () => {
  const rough = () => city([[7, 97, 102, 158, 123]]);
  const close = rough();
  clearRoadStructures(close, [BRIDGE]);
  expect(close.index).toHaveLength(6);

  const far = rough();
  clearRoadStructures(far, [BRIDGE], true);
  expect(far.index).toHaveLength(0);
});
