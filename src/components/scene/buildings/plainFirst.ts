import { VERTICAL_SCALE } from "../terrain/scale";
import type { PackedBuildingData, TileFrame } from "./decode";
import { BLOCK_INDICES, boundBlocks } from "./peaks";
import {
  LATER_ROWS,
  MAPPED_ROWS,
  TOWER_ROWS,
  TRIM_ROWS,
  WINDOWLESS_SEED,
} from "./seed";

// Sorts a tile's triangles by what there is to see on them, so that each lot
// can be drawn with a shader that has only that in it. A GPU keeps room for
// the most a shader might do, at every pixel, whether or not it does it: over
// Te Aro 19 pixels in 20 were paying for windows they didn't have, on roofs,
// blank walls, and walls too far off to show any. Run in the tile's worker:
// nothing here imports three.

/** What a block's triangles have on them; none of these, only their grey. */
export const HAS_WINDOWS = 1;
export const HAS_TOWER = 2;
export const HAS_TRIM = 4;

/** As flat as this a face has no windows, |normal.y| (uprightness, ./wall.ts). */
const PITCHED = 0.25;

/** The least of a triangle's shaders that would show all there is on it. */
function kindOf(rows: number, seed: number, up: number) {
  if (rows >= TOWER_ROWS && rows < TOWER_ROWS + 4) return HAS_TOWER;

  if (rows === TRIM_ROWS || rows === TRIM_ROWS + 1) return HAS_TRIM;

  // An opening, or a wall that has some baked for it.
  if (rows >= MAPPED_ROWS) return HAS_WINDOWS;

  if (up >= PITCHED) return 0;

  // Lamps, by night.
  if (seed >= WINDOWLESS_SEED) return HAS_WINDOWS;

  return rows % LATER_ROWS ? HAS_WINDOWS : 0;
}

/** Its corners in the world, x, y, z, m (as `world` in ./material.ts). */
function placed(
  { position: p, frame }: PackedBuildingData,
  { rel, ground }: TileFrame["encoding"]
) {
  const [west, north, width, depth] = frame;
  const world = new Float32Array((p.length / 4) * 3);

  for (let i = 0, j = 0; i < p.length; i += 4) {
    const under = (p[i + 3] / 65535) * ground.range + ground.min;
    world[j++] = west + (p[i] / 65535) * width;
    world[j++] =
      under * VERTICAL_SCALE + (p[i + 1] / 65535) * rel.range + rel.min;
    world[j++] = north + (p[i + 2] / 65535) * depth;
  }

  return world;
}

/**
 * Puts the triangles with nothing on them before the rest, then those with
 * windows, towers' and trim, each lot in the order it was, and marks and
 * bounds its blocks again. Close up and far off are sorted apart, and the
 * eaves stay after everything else. The last thing done to a tile, as what
 * comes before finds its walls by where they are in the file.
 *
 * Corners from `laidOut` on are of walls whose windows are in a layout. They
 * have them, whatever the façade there says so far: it's only told once the
 * page has the layout in its atlas (mapWalls, ./windowLayout.ts).
 */
export function plainFirst(
  data: PackedBuildingData,
  encoding: TileFrame["encoding"],
  laidOut = Infinity
) {
  const { extra, index, blocks } = data;

  // One too small to have any is drawn all in one go.
  if (!blocks) return;
  const { near = index.length, core = near, far = index.length } = data;
  const world = placed(data, encoding);
  const kinds = new Uint8Array(index.length / 3);

  for (let i = 0; i < index.length; i += 3) {
    const a = 3 * index[i];
    const b = 3 * index[i + 1];
    const c = 3 * index[i + 2];
    const ux = world[b] - world[a];
    const uy = world[b + 1] - world[a + 1];
    const uz = world[b + 2] - world[a + 2];
    const vx = world[c] - world[a];
    const vy = world[c + 1] - world[a + 1];
    const vz = world[c + 2] - world[a + 2];
    const y = uz * vx - ux * vz;
    const area = Math.hypot(uy * vz - uz * vy, y, ux * vy - uy * vx);
    const word = 4 * index[i];

    kinds[i / 3] =
      index[i] >= laidOut
        ? HAS_WINDOWS
        : kindOf(
            extra[word + 3] & 255,
            extra[word + 1],
            area ? Math.abs(y) / area : 1
          );
  }

  const from = index.slice();
  const was = kinds.slice();

  for (const [start, end] of [
    [0, core],
    [core, near],
    [far, index.length],
  ]) {
    let at = start;

    for (const kind of [0, HAS_WINDOWS, HAS_TOWER, HAS_TRIM])
      for (let i = start; i < end; i += 3) {
        if (was[i / 3] !== kind) continue;
        kinds[at / 3] = kind;
        index[at++] = from[i];
        index[at++] = from[i + 1];
        index[at++] = from[i + 2];
      }
  }

  const marks = new Uint8Array(blocks.length / 6);

  for (let t = 0; t < kinds.length; t++)
    marks[Math.floor((3 * t) / BLOCK_INDICES)] |= kinds[t];

  data.marks = marks;
  boundBlocks(world, index, blocks);
}
