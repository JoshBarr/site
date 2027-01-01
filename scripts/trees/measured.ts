// The city's trees as the 1 m lidar has them: measure.py says how, and why the
// survey's own records (build_trees.py) have them a metre off, and some too
// narrow. Those stay as they are on the disk, in the order they thin out in, and
// every step that reads them puts this over them first.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { TreeTile } from "../../src/components/scene/trees/manifest";
import { crowdedOut, moveTrees, type Fits } from "./fits";

const FILE = "scripts/trees/measured.json.gz";

/**
 * A tile's, a list to each thing that's told: how far on each tree is from the
 * last, its move east and south in decimetres, and in the survey's own steps its
 * radius, which is 0 if it isn't a tree, its height and how far up its ground is.
 * Then its kind.
 */
export type Rows = [
  on: number[],
  east: number[],
  south: number[],
  radius: number[],
  height: number[],
  up: number[],
  kind: number[],
];

export interface Measured {
  /** The tree survey's. */
  version: string;
  tiles: Record<string, Rows>;
}

/** What was measured, for a survey, and what it was read from. */
export function readMeasured(version: string | undefined) {
  const source = readFileSync(FILE);
  const measured: Measured = JSON.parse(gunzipSync(source).toString());

  if (measured.version !== version)
    throw Error("Tree survey changed. Run scripts/trees/measure.py");

  return { measured, source };
}

/** Each tree that's in a tile's rows, by its place in the tile. */
function* each(rows: Rows) {
  let tree = 0;

  for (let i = 0; i < rows[0].length; i++) {
    tree += rows[0][i];
    yield { tree, i };
  }
}

/** The ones that are a part of another tree, or no tree at all. */
export const partsIn = (rows: Rows | undefined) =>
  rows
    ? each(rows)
        .filter(({ i }) => !rows[3][i])
        .map(({ tree }) => tree)
        .toArray()
    : [];

/**
 * Puts a band's trees, whose first is the tile's `start`th, where they were
 * measured, at their size. `bits` of the ground's word are the kind.
 */
export function measure(
  data: Uint16Array<ArrayBuffer>,
  start: number,
  { size }: Pick<TreeTile, "size">,
  rows: Rows | undefined,
  bits = 0
) {
  if (!rows) return data;
  const step = 65535 / size / 10;
  const low = 0xffff >> bits;
  const [, east, south, radius, height, up, kind] = rows;

  const place = (at: number, by: number) =>
    Math.min(Math.max(Math.round(data[at] + by * step), 0), 65535);

  for (const { tree, i } of each(rows)) {
    const at = (tree - start) * 4;

    if (at < 0 || !radius[i]) continue;

    if (at >= data.length) break;
    data[at] = place(at, east[i]);
    data[at + 1] = place(at + 1, south[i]);

    const ground = Math.min(Math.max((data[at + 2] & low) + up[i], 0), low);
    data[at + 2] = bits ? (kind[i] << (16 - bits)) | ground : ground;
    data[at + 3] = (Math.min(height[i], 255) << 8) | Math.min(radius[i], 255);
  }

  return data;
}

/** A band's trees where they're drawn: as they were measured, and then where
 * there's room for each. */
export const stood = (
  bytes: Uint8Array,
  start: number,
  tile: TreeTile,
  { measured, fits }: { measured: Measured; fits: Fits },
  bits?: number
) =>
  moveTrees(
    measure(
      new Uint16Array(new Uint8Array(bytes).buffer),
      start,
      tile,
      measured.tiles[tile.key],
      bits
    ),
    start,
    tile.size,
    fits.tiles[tile.key]
  );

/** And the ones that aren't, by their places in the tile: no room, or no tree. */
export const leftOut = (
  key: string,
  { measured, fits }: { measured: Measured; fits: Fits }
) => [...crowdedOut(fits.tiles[key]), ...partsIn(measured.tiles[key])];
