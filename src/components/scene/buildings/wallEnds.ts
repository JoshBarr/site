import { type Layout } from "./windowLayout";
import { CAP_ROWS, TRIM_ROWS } from "./seed";

// What's at the two ends of each wall with windows, from the other walls
// that meet it there. Run in the tile's worker: nothing here imports three.

/** A wall turns away from its street at its left end, and its right. */
export const LEFT_CORNER = 1;
export const RIGHT_CORNER = 2;

/** There's a downpipe by its right corner. */
export const DOWNPIPE = 4;

/** It's a panel in front of a wall, by the window file: its windows can't be
 * set back into it. */
export const PANEL = 8;

/** Two walls' ends are one place when they're this near, m. */
const SAME = 0.05;

/** The least height they share there, m. */
const SHARED = 1;

/** Walls this tall have a gutter over them to drain, m. */
const DRAINED = [2.2, 9];

/** No window's nearer the corner than this where a pipe comes down, m. */
const PIPE_ROOM = 0.36;

type End = {
  wall: number;
  right: boolean;
  /** Along the wall, left to right, in plan. */
  dx: number;
  dz: number;
  low: number;
  high: number;
  turns: boolean;
  goesOn: boolean;
};

const cell = (at: number) => Math.round(at / SAME);

const hash = (x: number, z: number) =>
  Math.imul(Math.imul(x, 0x9e3779b1) ^ z, 0x85ebca6b) >>> 8;

/**
 * Which ends are at a place, to within a cell each way. Flat arrays: a big
 * tile has thousands of ends, and tens of thousands of triangles to look for.
 */
function placed(ends: End[], position: ArrayLike<number>, corners: number[]) {
  const size = 2 ** Math.ceil(Math.log2(18 * ends.length + 1));
  const heads = new Int32Array(size).fill(-1);
  const next = new Int32Array(9 * ends.length);
  const xs = new Int32Array(next.length);
  const zs = new Int32Array(next.length);
  let count = 0;

  for (const v of corners)
    for (let j = -1; j < 2; j++)
      for (let k = -1; k < 2; k++) {
        const x = cell(position[v] + j * SAME);
        const z = cell(position[v + 2] + k * SAME);
        const bucket = hash(x, z) & (size - 1);

        xs[count] = x;
        zs[count] = z;
        next[count] = heads[bucket];
        heads[bucket] = count++;
      }

  return {
    /** The first entry at a place, -1 for none. */
    first: (x: number, z: number) => {
      let at = heads[hash(x, z) & (size - 1)];

      while (at >= 0 && (xs[at] !== x || zs[at] !== z)) at = next[at];

      return at;
    },
    /** The next there after one. */
    after: (at: number) => {
      const x = xs[at];
      const z = zs[at];

      do at = next[at];
      while (at >= 0 && (xs[at] !== x || zs[at] !== z));

      return at;
    },
    end: (at: number) => ends[Math.floor(at / 9)],
  };
}

export function wallEnds(
  { walls, boxes, starts }: Layout,
  position: ArrayLike<number>,
  extra: ArrayLike<number>,
  index: ArrayLike<number>
) {
  const ends: End[] = [];
  const corners: number[] = [];

  for (let i = 0; i < starts.length; i++) {
    if (!walls[6 * i + 4]) continue;
    const [a, b, c] = [0, 1, 2].map((k) => 3 * walls[6 * i + k]);
    const x = position[b] - position[a];
    const z = position[b + 2] - position[a + 2];
    const width = Math.hypot(x, z);

    for (const v of [a, b]) {
      const end = {
        wall: i,
        right: v === b,
        dx: x / width,
        dz: z / width,
        low: position[c + 1],
        high: position[v + 1],
        turns: false,
        goesOn: false,
      };

      ends.push(end);
      corners.push(v);
    }
  }

  const places = placed(ends, position, corners);

  for (let i = 0; i < index.length; i += 3) {
    const a = 3 * index[i];
    const b = 3 * index[i + 1];
    const c = 3 * index[i + 2];

    const rows = extra[4 * index[i] + 3] & 255;

    if (rows === TRIM_ROWS || rows === CAP_ROWS) continue;
    const ux = position[b] - position[a];
    const uy = position[b + 1] - position[a + 1];
    const uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a];
    const vy = position[c + 1] - position[a + 1];
    const vz = position[c + 2] - position[a + 2];
    const nx = uy * vz - uz * vy;
    const nz = ux * vy - uy * vx;
    const size = Math.sqrt(nx * nx + nz * nz);

    // Roofs, and slivers.
    if (size < 0.02 || Math.abs(uz * vx - ux * vz) > 0.05 * size) continue;
    const dx = nz / size;
    const dz = -nx / size;
    let left = a;
    let right = a;

    for (const v of [b, c]) {
      const at = position[v] * dx + position[v + 2] * dz;

      if (at < position[left] * dx + position[left + 2] * dz) left = v;

      if (at > position[right] * dx + position[right + 2] * dz) right = v;
    }

    const low = Math.min(position[a + 1], position[b + 1], position[c + 1]);
    const high = Math.max(position[a + 1], position[b + 1], position[c + 1]);

    // Another wall's left end meets the right end of ours, and its right
    // our left.
    for (const v of [left, right])
      for (
        let at = places.first(cell(position[v]), cell(position[v + 2]));
        at >= 0;
        at = places.after(at)
      ) {
        const end = places.end(at);

        if (end.right !== (v === left)) continue;

        if (Math.min(high, end.high) - Math.max(low, end.low) < SHARED)
          continue;

        if (dx * end.dx + dz * end.dz > 0.98) {
          end.goesOn = true;
          continue;
        }

        // Which way it goes from here: back from the street, or out to it.
        const out = (dz * end.dx - dx * end.dz) * (v === left ? 1 : -1);

        if (out < -0.3) end.turns = true;
      }
  }

  const found = new Uint8Array(starts.length);

  for (const { wall, right, turns, goesOn } of ends)
    if (turns && !goesOn) found[wall] |= right ? RIGHT_CORNER : LEFT_CORNER;

  for (let i = 0; i < starts.length; i++)
    if (walls[6 * i + 5]) found[i] |= PANEL;

  for (let i = 0; i < starts.length; i++) {
    if (!(found[i] & RIGHT_CORNER)) continue;
    const [a, b, c] = [0, 1, 2].map((k) => 3 * walls[6 * i + k]);
    const height = position[b + 1] - position[c + 1];

    // One up a gable has no gutter.
    if (
      Math.abs(position[a + 1] - position[b + 1]) > 0.04 ||
      height < DRAINED[0] ||
      height > DRAINED[1]
    )
      continue;

    const width = Math.hypot(
      position[b] - position[a],
      position[b + 2] - position[a + 2]
    );

    let last = 0;

    for (let j = 0; j < walls[6 * i + 4]; j++)
      last = Math.max(last, boxes[4 * (starts[i] + j) + 1]);

    if (width * (1 - last / 65535) < PIPE_ROOM) continue;

    // At about half of them, whichever tile it's in.
    const seed = extra[4 * walls[6 * i] + 1] & 1023;

    if ((seed * 7 + Math.round(width * 100)) % 9 < 5) found[i] |= DOWNPIPE;
  }

  return found;
}
