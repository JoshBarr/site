import { expect, it } from "vitest";
import {
  crowdedOut,
  deckBeside,
  fit,
  moveTrees,
  type Surroundings,
} from "../../scripts/trees/fits";

/** Ground with a block on it, x and z in `box`, `high` m, and a road or not. */
const block = (
  [x0, z0, x1, z1]: number[],
  high: number,
  road: (x: number, z: number) => boolean = () => false
): Surroundings => ({
  cell: 0.5,
  roof: (x, z) => (x >= x0 && x <= x1 && z >= z0 && z <= z1 ? high : -Infinity),
  road,
});

const tree = { x: 0, z: 0, ground: 0, height: 9, radius: 3 };

it("leaves a tree with room where it is", () => {
  expect(fit(tree, block([4, -20, 20, 20], 12))).toBeNull();
});

it("leaves a crown that hangs over a low roof", () => {
  expect(fit(tree, block([1.5, -20, 20, 20], 3))).toBeNull();
});

it("lets a crown's edge over a roof its middle couldn't be over", () => {
  // Its leaves start 3.3 m up by the trunk, and 5.2 at the edge.
  const wide = { ...tree, height: 12, radius: 5.5 };
  expect(fit(wide, block([4, -20, 20, 20], 4))).toBeNull();

  const under = fit(wide, block([2, -20, 20, 20], 4.3))!;
  const beside = fit(wide, block([2, -20, 20, 20], 12))!;
  expect(under.radius).toBeGreaterThan(5);
  expect(under.dx).toBeGreaterThan(beside.dx + 1);
});

it("moves a tree the lidar saw in a building out of it, trimmed to fit", () => {
  const found = fit(tree, block([-1, -20, 20, 20], 12))!;
  expect(found.dx).toBeLessThan(-1.5);
  expect(found.radius).toBeGreaterThan(1.3);
  // The wall's at -1, and leaves may touch it.
  expect(found.dx + found.radius).toBeLessThan(-0.5);
});

it("won't stand one on a road to do it", () => {
  const found = fit(
    tree,
    block([-1, -20, 20, 20], 12, (x) => x < -4)
  )!;

  expect(found.radius && found.dx).toBeGreaterThanOrEqual(-3.5);
});

it("gives a wide tree's trunk more room, if there is any", () => {
  // A wall on one side of a strip, and a road on the other.
  const strip = (wide: number) =>
    fit(
      { ...tree, height: 15, radius: 10 },
      {
        ...block([-40, -40, -3, 40], 30, (x) => x > wide),
      }
    )!;

  expect(strip(9).dx).toBeLessThanOrEqual(7);
  expect(strip(9).radius).toBeGreaterThan(4);
  // With less, it's half a metre off, as any tree is.
  expect(strip(2.5).radius && strip(2.5).dx).toBeLessThanOrEqual(2);
});

it("leaves out a tree with no room at all", () => {
  expect(fit(tree, block([-20, -20, 20, 20], 12))?.radius).toBe(0);
});

it("leaves out what the lidar made of a tower's side", () => {
  const echo = { ...tree, height: 32, radius: 7 };
  expect(fit(echo, block([2, -20, 40, 20], 58))?.radius).toBe(0);
  // A tall tree by a house is a tree.
  expect(fit(echo, block([2, -20, 40, 20], 6))?.radius).not.toBe(0);
});

it("keeps a crown out of a bridge beside it, unless it's all under or over", () => {
  // The top of the seal, over ground at 0.
  expect(deckBeside(tree, 6)).toBe(6);
  expect(deckBeside(tree, 12)).toBe(-Infinity);
  expect(deckBeside(tree, 0.5)).toBe(-Infinity);

  const found = fit(tree, block([1, -20, 20, 20], deckBeside(tree, 6)))!;
  expect(found.dx).toBeLessThan(0);
});

it("moves, trims and drops by a tree's place in its tile", () => {
  // Trees 4 to 6 of a tile, in a band's file that starts at the fourth.
  const data = new Uint16Array(
    [0, 1, 2].flatMap((i) => [1000 + i, 2000, (3 << 12) | 40, (36 << 8) | 30])
  );

  // Tree 1's in an earlier band. Then 5 moves, and there's no room for 6.
  const rows = [1, 9, 9, 9, 9, 4, 10, -10, 17, -2, 1, 0, 0, 0, 0];
  const moved = moveTrees(data, 4, 1024, rows);

  expect(Array.from(moved.slice(0, 4))).toEqual([1000, 2000, 12328, 9246]);
  expect(Array.from(moved.slice(4, 8))).toEqual([
    1065,
    1936,
    (3 << 12) | 38,
    (36 << 8) | 17,
  ]);
  expect(crowdedOut(rows)).toEqual([6]);
});
