// Room for trees. The lidar has a tree's top and spread, not its trunk, and a
// crown that hangs over a roof is measured as if it stood in the house. What
// ../trees/fit.ts finds for each one that doesn't fit where it is: how far to
// move it, the crown there's room for, or that there's none.
import { readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync, brotliDecompressSync, constants } from "node:zlib";

const FILE = "scripts/trees/fits.json.br";

/** A tree's place, m from a corner, with its ground, height and radius, m. */
export interface Stand {
  x: number;
  z: number;
  ground: number;
  height: number;
  radius: number;
}

/** What's around a tree: roofs and roads, on a grid. */
export interface Surroundings {
  /** A cell's side, m, and the cell a place is in. */
  cell: number;
  /** The roof over a cell so many along and down from a place, m, or -Infinity. */
  roof(x: number, z: number): number;
  /** Whether there's a road there, at the ground's level. */
  road(x: number, z: number): boolean;
}

/** A tree's move, m, and its new radius, m: 0 if there's no room for it. */
export interface Fit {
  dx: number;
  dz: number;
  radius: number;
}

/** This much of a crown can be in a building: leaves at its edge are sparse. */
const SHARE = 0.05;

/** And it can touch one by this much, m. */
const TOUCH = 0.4;

/**
 * How far down a crown its lowest leaves are, over the trunk and at its edge,
 * as shares of its depth: they curve up between. There are a few lower, which
 * can brush a roof.
 */
const MIDST = 0.8;
const EDGE = 0.6;

/**
 * So a low roof can reach in under the edge. How much wider than its way to
 * the trunk a crown can be over one, for the roofs it's told apart by.
 */
const OVERHANGS = [1, 1.3, 1.8];

/** A roof this far over the ground is a building a trunk can't be in, m. */
const LOW = 0.8;

/**
 * A trunk's this far from a wall or a road, m, and if there's room this share
 * of the crown's radius: a wide tree leans, and its boughs start low.
 */
const TRUNK = 0.5;
const BOUGHS = 0.2;

/** It moves no further than this, m, and less for a small tree. */
const FURTHEST = 5;

/** Moving a metre is worth this much less crown, m. */
const MOVE = 0.35;

/** What's left of a crown: its share of the old one, its height, and m. */
const LEFT = 0.45;
const SLENDER = 0.1;
const LEAST = 0.8;

/**
 * Taller than this, m, and with a building this much of its height right by
 * it, a tree that doesn't fit isn't one: the lidar saw the building's side.
 */
const TALL = 15;
const AS_HIGH = 0.85;

/** A road this near a trunk's ground, up or down, is one it'd stand on, m. */
export const LEVEL = 2;

/** A bridge's deck is this deep: a tree shorter than what's left is under it, m. */
const DECK = 1.2;

/** The ways to look from a trunk. */
const ROUND = Array.from({ length: 8 }, (_, i) => [
  Math.cos((i * Math.PI) / 4),
  Math.sin((i * Math.PI) / 4),
]);

const NO_ROOM: Fit = { dx: 0, dz: 0, radius: 0 };

/** How deep a crown is, as drawn, m. */
const depth = (height: number, radius: number) =>
  Math.min(Math.max(radius * 1.9, height * 0.45), height * 0.9);

/**
 * A road or a railway at `level` as a roof over a tree, m, or -Infinity: its
 * crown keeps out of a bridge as out of a building, unless it's all under it.
 */
export const deckBeside = ({ ground, height }: Stand, level: number) =>
  level > ground + LEVEL && level - DECK < ground + height ? level : -Infinity;

/** Where a tree fits, or null if it does where it is. */
export function fit(tree: Stand, around: Surroundings): Fit | null {
  const { x, z, ground, height, radius } = tree;
  const { cell } = around;
  const crown = depth(height, radius);
  const foot = ground + height - crown * MIDST;

  /** How far over the ground its leaves start, some share of the way out. */
  const under = (out: number) =>
    ground +
    height -
    crown * (EDGE + (MIDST - EDGE) * Math.sqrt(Math.max(1 - out * out, 0)));

  const reach = Math.ceil(radius / cell);
  let within = 0;
  let blocked = 0;
  let highest = -Infinity;

  for (let j = -reach; j <= reach; j++)
    for (let i = -reach; i <= reach; i++) {
      const away = Math.hypot(i, j) * cell;

      if (away > radius) continue;
      within++;

      const roof = around.roof(x + i * cell, z + j * cell);

      if (roof > foot && roof > under(away / radius)) blocked++;
      highest = Math.max(highest, roof);
    }

  const stands = (px: number, pz: number) =>
    around.roof(px, pz) <= ground + LOW && !around.road(px, pz);

  if (blocked <= SHARE * within && stands(x, z)) return null;

  if (blocked && height > TALL && highest > ground + height * AS_HIGH)
    return NO_ROOM;

  // How far every place near it is from the nearest building its crown would
  // be in, stepping out from each building a cell at a time.
  const furthest = Math.min(FURTHEST, radius + 1);
  const half = Math.ceil((furthest + radius) / cell) + 1;
  const side = 2 * half + 1;

  // Over the lower ones it can be wider than that.
  const clears = OVERHANGS.map(() =>
    new Float32Array(side * side).fill(Infinity)
  );

  const heights = OVERHANGS.map((wider) => under(1 / wider));

  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const roof = around.roof(x + (i - half) * cell, z + (j - half) * cell);

      if (roof <= foot) continue;
      const over = heights.findLastIndex((from) => roof <= from);
      clears[Math.max(over, 0)][j * side + i] = 0;
    }

  const sweep = (
    clear: Float32Array,
    from: number,
    to: number,
    step: number
  ) => {
    for (let j = from; j !== to; j += step)
      for (let i = from; i !== to; i += step) {
        const at = j * side + i;

        const near = (di: number, dj: number, d: number) => {
          const a = i + di;
          const b = j + dj;

          if (a < 0 || b < 0 || a >= side || b >= side) return;
          clear[at] = Math.min(clear[at], clear[b * side + a] + d * cell);
        };

        near(-step, 0, 1);
        near(0, -step, 1);
        near(-step, -step, Math.SQRT2);
        near(step, -step, Math.SQRT2);
      }
  };

  for (const clear of clears) {
    sweep(clear, 0, side, 1);
    sweep(clear, side - 1, -1, -1);
  }

  const widest = (at: number) =>
    clears.reduce(
      (most, clear, n) => Math.min(most, clear[at] * OVERHANGS[n]),
      Infinity
    );

  const most = Math.floor(furthest / cell);
  const least = Math.max(LEAST, radius * LEFT, height * SLENDER);

  const place = (trunk: number) => {
    let best: Fit | null = null;
    let score = -Infinity;

    for (let j = -most; j <= most; j++)
      for (let i = -most; i <= most; i++) {
        const moved = Math.hypot(i, j) * cell;

        if (moved > furthest) continue;

        const room = Math.min(
          radius,
          widest((j + half) * side + i + half) - cell / 2 + TOUCH
        );

        const worth = room - moved * MOVE;

        if (room < least || worth <= score) continue;
        const dx = i * cell;
        const dz = j * cell;

        if (
          !stands(x + dx, z + dz) ||
          !ROUND.every(([u, v]) =>
            stands(x + dx + u * trunk, z + dz + v * trunk)
          )
        )
          continue;
        score = worth;
        best = { dx, dz, radius: room };
      }

    return best;
  };

  return place(Math.max(TRUNK, radius * BOUGHS)) ?? place(TRUNK) ?? NO_ROOM;
}

/**
 * For each tile, five numbers a tree: how far on it is from the last, its
 * move east and south in decimetres, its radius and how far up its ground is
 * in the tile's own steps.
 */
export interface Fits {
  /** The tree survey's. */
  version: string;
  tiles: Record<string, number[]>;
}

export const FIELDS = 5;

export function readFits() {
  const source = readFileSync(FILE);
  const fits: Fits = JSON.parse(brotliDecompressSync(source).toString());

  return { fits, source };
}

export function writeFits(fits: Fits) {
  const bytes = brotliCompressSync(JSON.stringify(fits), {
    params: { [constants.BROTLI_PARAM_LGWIN]: 22 },
  });

  writeFileSync(FILE, bytes);

  return bytes.length;
}

/** The trees there's no room for, by their places in the tile. */
export function crowdedOut(rows: number[] = []) {
  const found: number[] = [];

  for (let i = 0, tree = 0; i < rows.length; i += FIELDS) {
    tree += rows[i];

    if (!rows[i + 3]) found.push(tree);
  }

  return found;
}

/**
 * Moves and trims a band's trees, whose first is the tile's `start`th. Each
 * is x, z, its ground and kind, then its height over its radius.
 */
export function moveTrees(
  data: Uint16Array<ArrayBuffer>,
  start: number,
  size: number,
  rows: number[] = []
) {
  const step = 65535 / size / 10;

  const place = (at: number, by: number) =>
    Math.min(Math.max(Math.round(data[at] + by * step), 0), 65535);

  for (let i = 0, tree = 0; i < rows.length; i += FIELDS) {
    tree += rows[i];
    const at = (tree - start) * 4;

    if (at < 0) continue;

    if (at >= data.length) break;
    const [, dx, dz, radius, up] = rows.slice(i, i + FIELDS);

    if (!radius) continue;
    data[at] = place(at, dx);
    data[at + 1] = place(at + 1, dz);
    data[at + 2] += up;
    data[at + 3] = (data[at + 3] & 0xff00) | radius;
  }

  return data;
}
