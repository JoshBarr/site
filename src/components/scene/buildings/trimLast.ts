import { CAP_ROWS, TRIM_ROWS } from "./seed";

/** Wider than this it's a wall that happens to be painted as trim, m. */
const BOARD = 0.3;

/** How much a face that isn't an underside can face down. */
const UNDER = -0.3;

/** A piece of trim that faces up more than this over all is a capping. */
const CAPPING = 0.1;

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
  const boards = new (index instanceof Uint32Array ? Uint32Array : Uint16Array)(
    index.length
  );

  let trims = 0;

  for (let i = 0; i < index.length; i += 3) {
    if ((extra[index[i] * stride + 3] & 255) !== TRIM_ROWS) continue;
    boards[trims++] = index[i];
    boards[trims++] = index[i + 1];
    boards[trims++] = index[i + 2];
  }

  markCaps(position, extra, boards.subarray(0, trims), stride);

  let core = 0;
  let rest = 0;

  for (let i = 0; i < index.length; i += 3) {
    const rows = extra[index[i] * stride + 3] & 255;
    let board = rows === TRIM_ROWS || rows === CAP_ROWS;

    if (board) {
      faceOf(position, index, i);
      board = face.up < UNDER || face.wide < BOARD;
    }

    for (let k = i; k < i + 3; k++) {
      if (board) boards[rest++] = index[k];
      else index[core++] = index[k];
    }
  }

  index.set(boards.subarray(0, rest), core);

  return core;
}

/**
 * How big a triangle is, how far up it faces, and how wide it is across its
 * longest side: into `face`, as there's one for each of a tile's thousands.
 */
function faceOf(p: ArrayLike<number>, index: ArrayLike<number>, i: number) {
  const a = 3 * index[i];
  const b = 3 * index[i + 1];
  const c = 3 * index[i + 2];
  const ux = p[b] - p[a];
  const uy = p[b + 1] - p[a + 1];
  const uz = p[b + 2] - p[a + 2];
  const vx = p[c] - p[a];
  const vy = p[c + 1] - p[a + 1];
  const vz = p[c + 2] - p[a + 2];
  const nx = uy * vz - uz * vy;
  const up = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const area = Math.sqrt(nx * nx + up * up + nz * nz);

  const long = Math.sqrt(
    Math.max(
      ux * ux + uy * uy + uz * uz,
      vx * vx + vy * vy + vz * vz,
      (vx - ux) ** 2 + (vy - uy) ** 2 + (vz - uz) ** 2
    )
  );

  face.area = area;
  face.up = area ? up / area : 0;
  face.wide = area ? area / long : 0;
}

const face = { area: 0, up: 0, wide: 0 };

/**
 * The cappings, a whole piece of joined trim at a time: its faces share corners
 * and so their rows. On its own a face can't tell. A steep hip's capping faces
 * out more than up, and calling that one a board took every capping joined to
 * it along: a roof's ridges all came out as undersides, black.
 */
function markCaps(
  p: ArrayLike<number>,
  extra: Uint16Array,
  trim: Uint16Array | Uint32Array,
  stride: number
) {
  const joined = new Uint32Array(extra.length / stride);

  for (let i = 0; i < trim.length; i++) joined[trim[i]] = trim[i];

  const piece = (v: number) => {
    while (joined[v] !== v) v = joined[v] = joined[joined[v]];

    return v;
  };

  for (let i = 0; i < trim.length; i += 3) {
    const a = piece(trim[i]);
    joined[piece(trim[i + 1])] = a;
    joined[piece(trim[i + 2])] = a;
  }

  // How much of it faces up, less what faces down, and how much there is.
  const up = new Float32Array(joined.length);
  const all = new Float32Array(joined.length);

  for (let i = 0; i < trim.length; i += 3) {
    faceOf(p, trim, i);
    const a = piece(trim[i]);
    up[a] += face.up * face.area;
    all[a] += face.area;
  }

  for (let i = 0; i < trim.length; i++) {
    const a = piece(trim[i]);

    if (!(up[a] > CAPPING * all[a])) continue;
    const at = trim[i] * stride + 3;
    extra[at] = (extra[at] & ~255) | CAP_ROWS;
  }
}
