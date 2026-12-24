import { TOWER_ROWS } from "./seed";

// How high a tile's buildings stand, on a grid across it: what's nearest the
// camera decides how much of a tile's façades there is to shade, and a box
// round the whole of one is as tall as its tallest building on its highest
// ground. Worked out in the tile's worker, so nothing here may import three.

/** Squares across a tile, and down it: about 65 m each in the finest. */
const SIDE = 8;
const SQUARES = SIDE * SIDE;

// Meshopt already places nearby triangles together. Bound runs in that
// order so a camera clipping the tile can skip whole vertex shader runs
// without a second index buffer or moving the window and shadow indices.
export const BLOCK_INDICES = 256 * 3;

export function blockBounds(indices: number) {
  if (indices <= BLOCK_INDICES) return undefined;

  return new Float32Array(Math.ceil(indices / BLOCK_INDICES) * 6);
}

/** Where a tile's buildings reach, m (BuildingTile and TileFrame are these). */
interface Extent {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/**
 * The top of the highest triangle over each square, world m, for every
 * building and then again for the measured towers alone; -Infinity over
 * none. A triangle counts in every square its bounds touch.
 */
export function peaksOf(
  position: Float32Array,
  extra: Uint16Array,
  index: ArrayLike<number>,
  { minX, minZ, maxX, maxZ }: Extent,
  blocks?: Float32Array
) {
  const peaks = new Float32Array(SQUARES * 2).fill(-Infinity);
  const across = SIDE / Math.max(maxX - minX, 1e-3);
  const down = SIDE / Math.max(maxZ - minZ, 1e-3);

  const square = (at: number) =>
    Math.min(Math.max(Math.floor(at), 0), SIDE - 1);

  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3;
    const b = index[i + 1] * 3;
    const c = index[i + 2] * 3;
    const top = Math.max(position[a + 1], position[b + 1], position[c + 1]);
    const rows = extra[index[i] * 4 + 3] & 255;
    const tower = rows >= TOWER_ROWS && rows < TOWER_ROWS + 4;

    const west = Math.min(position[a], position[b], position[c]);
    const east = Math.max(position[a], position[b], position[c]);
    const north = Math.min(position[a + 2], position[b + 2], position[c + 2]);
    const south = Math.max(position[a + 2], position[b + 2], position[c + 2]);

    if (blocks) {
      const k = Math.floor(i / BLOCK_INDICES) * 6;
      const first = i % BLOCK_INDICES === 0;

      const bottom = Math.min(
        position[a + 1],
        position[b + 1],
        position[c + 1]
      );

      blocks[k] = first ? west : Math.min(blocks[k], west);
      blocks[k + 1] = first ? bottom : Math.min(blocks[k + 1], bottom);
      blocks[k + 2] = first ? north : Math.min(blocks[k + 2], north);
      blocks[k + 3] = first ? east : Math.max(blocks[k + 3], east);
      blocks[k + 4] = first ? top : Math.max(blocks[k + 4], top);
      blocks[k + 5] = first ? south : Math.max(blocks[k + 5], south);
    }

    const lastX = square((east - minX) * across);
    const lastZ = square((south - minZ) * down);

    for (let z = square((north - minZ) * down); z <= lastZ; z++) {
      for (let x = square((west - minX) * across); x <= lastX; x++) {
        const at = z * SIDE + x;

        if (top > peaks[at]) peaks[at] = top;

        if (tower && top > peaks[SQUARES + at]) peaks[SQUARES + at] = top;
      }
    }
  }

  return peaks;
}

/**
 * No building in the tile is nearer `eye` than this, m, nor any tower of its
 * than `towers`: from the eye to each square's box, open underneath.
 */
export function nearestTo(
  eye: { x: number; y: number; z: number },
  peaks: Float32Array,
  { minX, minZ, maxX, maxZ }: Extent
) {
  const width = (maxX - minX) / SIDE;
  const depth = (maxZ - minZ) / SIDE;
  let any = Infinity;
  let towers = Infinity;

  for (let i = 0; i < SQUARES; i++) {
    if (peaks[i] === -Infinity) continue;
    const west = minX + (i % SIDE) * width;
    const north = minZ + Math.floor(i / SIDE) * depth;
    const dx = Math.max(west - eye.x, eye.x - west - width, 0);
    const dz = Math.max(north - eye.z, eye.z - north - depth, 0);
    const flat = dx * dx + dz * dz;
    const over = Math.max(eye.y - peaks[i], 0);
    any = Math.min(any, flat + over * over);

    if (peaks[SQUARES + i] === -Infinity) continue;
    const above = Math.max(eye.y - peaks[SQUARES + i], 0);
    towers = Math.min(towers, flat + above * above);
  }

  return { any: Math.sqrt(any), towers: Math.sqrt(towers) };
}
