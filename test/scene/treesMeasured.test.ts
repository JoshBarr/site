// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  measure,
  partsIn,
  readMeasured,
  type Rows,
} from "../../scripts/trees/measured";
import type { TreesManifest } from "../../src/components/scene/trees/manifest";

// Trees 5 and 7 of a tile, and 8, which is a part of another.
const rows: Rows = [
  [5, 2, 1],
  [10, 0, 0],
  [-20, 0, 0],
  [45, 30, 0],
  [40, 36, 0],
  [2, -60, 0],
  [2, 0, 0],
];

/** Four trees of a band's file, which starts at the tile's fifth. */
const band = () =>
  new Uint16Array(
    [0, 1, 2, 3].flatMap((i) => [1000 + i, 2000, (3 << 12) | 40, 0x2414])
  );

it("puts a tree where it was measured, at its size and of its kind", () => {
  const data = measure(band(), 5, { size: 1024 }, rows, 4);

  // A metre east, and 2 m north: north is down.
  expect(Array.from(data.slice(0, 4))).toEqual([
    1064,
    1872,
    (2 << 12) | 42,
    (40 << 8) | 45,
  ]);
  // Its ground's as low as there is.
  expect(data[2 * 4 + 2]).toBe(0);
});

it("leaves the others as they were, and the ones it leaves out", () => {
  const data = measure(band(), 5, { size: 1024 }, rows, 4);

  expect(data.slice(4, 8)).toEqual(band().slice(4, 8));
  expect(data.slice(12)).toEqual(band().slice(12));
  expect(partsIn(rows)).toEqual([8]);
  expect(partsIn(undefined)).toEqual([]);
  expect(measure(band(), 5, { size: 1024 }, undefined)).toEqual(band());
});

it("has the survey's trees, in order, at the size of trees", () => {
  const manifest: TreesManifest = JSON.parse(
    readFileSync("public/trees/manifest.json", "utf8")
  );

  const { tiles } = readMeasured(manifest.version).measured;

  const counts = new Map(
    manifest.tiles.map(([x, y, count]) => [x + "/" + y, count])
  );

  const wrong = Object.entries(tiles).filter(([key, own]) => {
    const [on, , , radius, height] = own;
    const last = on.reduce((total, step) => total + step, 0);

    return (
      own.some((list) => list.length !== on.length) ||
      on.slice(1).some((step) => step < 1) ||
      last >= (counts.get(key) ?? 0) ||
      radius.some((r, i) => r && (r < 8 || r > 150 || height[i] < 4))
    );
  });

  expect(wrong.map(([key]) => key)).toEqual([]);
});
