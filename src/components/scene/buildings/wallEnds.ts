import { type Layout } from "./windowLayout";
import { CAP_ROWS, TRIM_ROWS } from "./seed";

// What's at the two ends of each wall with windows, from the other walls
// that meet it there. Run in the tile's worker: nothing here imports three.

/** A wall turns away from its street at its left end, and its right. */
export const LEFT_CORNER = 1;
export const RIGHT_CORNER = 2;

/** There's a downpipe by its right corner. */
export const DOWNPIPE = 4;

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

const cell = (x: number, z: number) =>
  (Math.round(x / SAME) + 2 ** 20) * 2 ** 21 + Math.round(z / SAME) + 2 ** 20;

export function wallEnds(
  { walls, boxes, starts }: Layout,
  position: ArrayLike<number>,
  extra: ArrayLike<number>,
  index: ArrayLike<number>
) {
  const ends: End[] = [];
  const cells = new Map<number, End[]>();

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

      for (let j = -1; j < 2; j++)
        for (let k = -1; k < 2; k++) {
          const key = cell(position[v] + j * SAME, position[v + 2] + k * SAME);

          const there = cells.get(key);

          if (there) there.push(end);
          else cells.set(key, [end]);
        }
    }
  }

  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [3 * index[i], 3 * index[i + 1], 3 * index[i + 2]];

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
    const size = Math.hypot(nx, nz);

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
      for (const end of cells.get(cell(position[v], position[v + 2])) ?? []) {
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
