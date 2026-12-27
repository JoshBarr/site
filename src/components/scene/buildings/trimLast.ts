import { CAP_ROWS, TRIM_ROWS } from "./seed";

/** Wider than this it's a wall that happens to be painted as trim, m. */
const BOARD = 0.3;

/** How much a face that isn't an underside can face down. */
const UNDER = -0.3;

/**
 * Puts a tile's fascias, soffits, cappings and posts after everything else,
 * otherwise in the order they were, and says how many indices come before
 * them. Far off they're smaller than a pixel and still cost what any triangle
 * does, and a shadow has the roof's edge without them. A whole gable can be
 * trim too, and stays with the walls: without it there's a hole. Those that
 * face up are cappings, and get rows of their own. Run in the tile's worker:
 * nothing here imports three.
 */
export function trimLast(
  position: ArrayLike<number>,
  extra: Uint16Array,
  index: Uint16Array | Uint32Array,
  stride: number
) {
  const all = index.slice();
  let trims = 0;

  for (let i = 0; i < index.length; i += 3)
    if ((extra[index[i] * stride + 3] & 255) === TRIM_ROWS) {
      all.copyWithin(trims, i, i + 3);
      trims += 3;
    }

  markCaps(position, extra, all.subarray(0, trims), stride);

  const boards = new (index instanceof Uint32Array ? Uint32Array : Uint16Array)(
    trims
  );

  let core = 0;
  let rest = 0;

  for (let i = 0; i < index.length; i += 3) {
    const rows = extra[index[i] * stride + 3] & 255;
    let board = rows === TRIM_ROWS || rows === CAP_ROWS;

    if (board) {
      const { up, wide } = faceOf(position, index, i);
      board = up < UNDER || wide < BOARD;
    }

    for (let k = i; k < i + 3; k++) {
      if (board) boards[rest++] = index[k];
      else index[core++] = index[k];
    }
  }

  index.set(boards.subarray(0, rest), core);

  return core;
}

/** How far up a triangle faces, and how wide it is across its longest side. */
function faceOf(p: ArrayLike<number>, index: ArrayLike<number>, i: number) {
  const [a, b, c] = [3 * index[i], 3 * index[i + 1], 3 * index[i + 2]];
  const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
  const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
  const up = uz * vx - ux * vz;
  const area = Math.hypot(uy * vz - uz * vy, up, ux * vy - uy * vx);

  const long = Math.max(
    Math.hypot(ux, uy, uz),
    Math.hypot(vx, vy, vz),
    Math.hypot(vx - ux, vy - uy, vz - uz)
  );

  return area ? { up: up / area, wide: area / long } : { up: 0, wide: 0 };
}

/** Only where every face at each of its corners is one too: they share rows. */
function markCaps(
  p: ArrayLike<number>,
  extra: Uint16Array,
  trim: Uint16Array | Uint32Array,
  stride: number
) {
  const count = trim.length / 3;
  const caps = new Uint8Array(count);
  const shared = new Uint8Array(extra.length / stride);

  for (let t = 0; t < count; t++)
    if (faceOf(p, trim, 3 * t).up > 0.3) caps[t] = 1;

  for (let changed = true; changed;) {
    changed = false;

    for (let t = 0; t < count; t++) {
      const corners = trim.subarray(3 * t, 3 * t + 3);

      if (caps[t] && corners.some((v) => shared[v])) caps[t] = 0;

      if (caps[t]) continue;

      for (const v of corners)
        if (!shared[v]) {
          shared[v] = 1;
          changed = true;
        }
    }
  }

  for (let t = 0; t < count; t++)
    if (caps[t])
      for (const v of trim.subarray(3 * t, 3 * t + 3))
        extra[v * stride + 3] = (extra[v * stride + 3] & ~255) | CAP_ROWS;
}
