import { MeshoptSimplifier } from "meshoptimizer";
import type { BuildingData } from "./decode";
import { BLOCK_INDICES, blockBounds, boundBlocks } from "./peaks";
import { CAP_ROWS, LATER_ROWS, TRIM_ROWS } from "./seed";
import type { Layout } from "./windowLayout";

// A close tile's triangles for further off: without its eaves, its roofs and
// blank walls as plain as COARSE lets them be. What costs the GPU there is how
// many triangles there are, most of them smaller than a pixel, and how many
// corners: up close each plane of a roof has its own, to say which way it
// faces (./roofPlanes.ts), and here they share them. Walls with windows stay
// just as they are, so nobody's lights change. Run in the tile's worker, a few
// ms each: nothing here imports three.

/** How far off a far tile's roofs can be, m. */
const COARSE = 0.4;

/** Narrower than this a face is a quarter of a pixel there, m. */
const THIN = 0.04;

/** Façades from this on have their windows by where their corners say. */
const MAPPED_ROWS = LATER_ROWS + 16;

const placed = (word: number) => {
  const rows = word & 255;

  return rows >= MAPPED_ROWS && (rows < TRIM_ROWS || rows > CAP_ROWS);
};

/**
 * Adds them to the tile's indices after the rest, from the start of a block
 * (./peaks.ts), and any corners they need. `data.far` is where they start.
 * `heights` are the corners' words from before the roofs' were written over.
 */
export async function addFarIndex(
  data: BuildingData,
  local: Uint16Array,
  heights: Uint16Array,
  layout?: Layout
) {
  const { extra, index, core } = data;

  // Only the finest level has eaves, and is ever this close.
  if (!core || core === index.length) return local;
  await MeshoptSimplifier.ready;
  const vertices = extra.length / 4;
  const locked = new Uint8Array(vertices);

  if (layout)
    for (let i = 0; i < layout.starts.length; i++)
      for (let k = 0; k < 4; k++) locked[layout.walls[6 * i + k]] = 1;

  // A tower's corners say which of its windows they're by, and a mapped
  // opening's which of its corners they are (wallOf in ./wall.ts). Two in the
  // same place can be by different ones.
  for (let v = 0; v < vertices; v++)
    if (placed(extra[4 * v + 3])) locked[v] = 1;

  const shared = weld(index.subarray(0, core), local, extra, heights, locked);
  const { position } = data;

  // Just the corners in use: to the simplifier any other in the same place is
  // a seam, and stays put.
  const used = new Int32Array(vertices).fill(-1);
  const corners = new Uint32Array(vertices);
  const spots = new Float32Array(3 * vertices);
  const fixed = new Uint8Array(vertices);
  let count = 0;

  for (let i = 0; i < shared.length; i++) {
    const v = shared[i];

    if (used[v] < 0) {
      used[v] = count;
      corners[count] = v;
      fixed[count] = locked[v];

      for (let k = 0; k < 3; k++) spots[3 * count + k] = position[3 * v + k];
      count++;
    }

    shared[i] = used[v];
  }

  const [plain] = MeshoptSimplifier.simplifyWithAttributes(
    shared,
    spots.subarray(0, 3 * count),
    3,
    new Float32Array(count),
    1,
    [0],
    fixed.subarray(0, count),
    0,
    COARSE,
    ["ErrorAbsolute", "Prune"]
  );

  for (let i = 0; i < plain.length; i++) plain[i] = corners[plain[i]];
  const far = plain.subarray(0, seen(plain, position, extra, locked));
  share(far, position, local, extra, heights, locked);

  // Where a roof's own corner stands for all that meet there, it needs one
  // that says how high it is instead.
  const added = new Map<number, number>();

  for (let i = 0; i < far.length; i++) {
    const v = far[i];

    if (extra[4 * v + 2] === heights[4 * v + 2]) continue;
    let to = added.get(v);

    if (to === undefined) added.set(v, (to = vertices + added.size));
    far[i] = to;
  }

  const total = vertices + added.size;

  const grown = <T extends Float32Array | Uint16Array>(
    from: T,
    size: number
  ) => {
    // SAFETY: an array's own constructor makes another of its kind.
    const to = new (from.constructor as new (length: number) => T)(
      total * size
    );

    to.set(from);

    for (const [v, at] of added)
      for (let k = 0; k < size; k++) to[at * size + k] = from[v * size + k];

    return to;
  };

  data.position = grown(position, 3);
  data.extra = grown(extra, 4);

  for (const [v, at] of added)
    for (let k = 0; k < 4; k++) data.extra[4 * at + k] = heights[4 * v + k];

  const start = Math.ceil(index.length / BLOCK_INDICES) * BLOCK_INDICES;

  const all = new (total > 65536 ? Uint32Array : Uint16Array)(
    start + far.length
  );

  all.set(index);
  all.set(far, start);
  data.index = all;
  data.far = start;
  data.near = index.length;
  data.blocks = blockBounds(all.length)!;
  boundBlocks(data.position, all, data.blocks);

  return grown(local, 4);
}

/** The same triangles, with one corner for all of a kind in each place. */
function weld(
  index: ArrayLike<number>,
  local: Uint16Array,
  extra: Uint16Array,
  heights: Uint16Array,
  locked: Uint8Array
) {
  const size = 2 ** Math.ceil(Math.log2(locked.length * 2));
  const table = new Int32Array(size).fill(-1);
  const first = new Int32Array(locked.length).fill(-1);

  const same = (a: number, b: number) =>
    local[4 * a] === local[4 * b] &&
    local[4 * a + 1] === local[4 * b + 1] &&
    local[4 * a + 2] === local[4 * b + 2] &&
    local[4 * a + 3] === local[4 * b + 3] &&
    extra[4 * a + 1] === extra[4 * b + 1] &&
    extra[4 * a + 3] === extra[4 * b + 3];

  const find = (v: number) => {
    let hash = 0;

    for (let k = 0; k < 4; k++)
      hash = Math.imul(hash ^ local[4 * v + k], 0x9e3779b1) ^ (hash >>> 15);
    hash = Math.imul(hash ^ extra[4 * v + 3], 0x9e3779b1);

    for (let at = (hash >>> 7) & (size - 1); ; at = (at + 1) & (size - 1)) {
      if (table[at] < 0) table[at] = v;

      if (same(table[at], v)) return table[at];
    }
  };

  // A wall's corner first, wherever there's one: it can be used as it is.
  for (const roofs of [false, true])
    for (let i = 0; i < index.length; i++) {
      const v = index[i];

      if (first[v] >= 0) continue;

      if (locked[v]) first[v] = v;
      else if ((extra[4 * v + 2] !== heights[4 * v + 2]) === roofs)
        first[v] = find(v);
    }

  const welded = new Uint32Array(index.length);

  for (let i = 0; i < welded.length; i++) welded[i] = first[index[i]];

  return welded;
}

/**
 * Has walls and roofs that meet share a corner there. A façade's word is its
 * triangles' first corner's (wallOf in ./wall.ts), so each is turned to start
 * from one with its own word, and the others can be any in the same place.
 */
function share(
  far: Uint32Array,
  p: Float32Array,
  local: Uint16Array,
  extra: Uint16Array,
  heights: Uint16Array,
  locked: Uint8Array
) {
  // How far apart a wall's bays are goes by its corners' words. No roof has
  // any, and what's mapped or trim keeps its own corners.
  const bays = (v: number) => {
    const word = extra[4 * v + 3];
    const rows = word & 255;

    return rows < LATER_ROWS ? 0 : 1 + ((word >> 11) & 3);
  };

  const shares = (v: number) => (extra[4 * v + 3] & 255) < MAPPED_ROWS;

  const same = (a: number, b: number) => {
    for (let k = 0; k < 4; k++)
      if (local[4 * a + k] !== local[4 * b + k]) return false;

    for (let k = 0; k < 3; k++)
      if (heights[4 * a + k] !== heights[4 * b + k]) return false;

    return true;
  };

  // The corners in each place: the first of them, and each one's next.
  const size = 2 ** Math.ceil(Math.log2(locked.length * 2));
  const table = new Int32Array(size).fill(-1);
  const head = new Int32Array(locked.length).fill(-1);
  const next = new Int32Array(locked.length).fill(-1);
  const uses = new Uint16Array(locked.length);
  const triangles: number[] = [];

  const place = (v: number) => {
    let hash = heights[4 * v + 1];

    for (let k = 0; k < 4; k++)
      hash = Math.imul(hash ^ local[4 * v + k], 0x9e3779b1) ^ (hash >>> 15);

    for (let at = (hash >>> 7) & (size - 1); ; at = (at + 1) & (size - 1)) {
      const first = table[at];

      if (first < 0) {
        table[at] = head[v] = v;

        return;
      }

      if (!same(first, v)) continue;
      head[v] = first;
      next[v] = next[first];
      next[first] = v;

      return;
    }
  };

  for (let i = 0; i < far.length; i += 3) {
    const a = far[i];
    const b = far[i + 1];
    const c = far[i + 2];

    // A wall with windows is given corners of its own (./windowAtlas.ts).
    if (locked[a] && locked[b] && locked[c]) continue;

    if (!shares(a) || !shares(b) || !shares(c)) continue;
    triangles.push(i);

    for (let k = i; k < i + 3; k++) if (!uses[far[k]]++) place(far[k]);
  }

  // The only one in its place is needed whatever happens.
  const kept = new Uint8Array(locked.length);

  for (let v = 0; v < kept.length; v++)
    if (head[v] === v && next[v] < 0) kept[v] = 1;

  // Then the fewest more that leave every triangle one with its word: those
  // with none so far take their most used.
  for (const i of triangles) {
    const a = far[i];
    const b = far[i + 1];
    const c = far[i + 2];
    let first = kept[a] ? 0 : kept[b] ? 1 : kept[c] ? 2 : -1;

    if (first < 0) {
      const most = Math.max(uses[a], uses[b], uses[c]);
      first = uses[a] === most ? 0 : uses[b] === most ? 1 : 2;
      kept[far[i + first]] = 1;
    }

    if (first === 0) continue;
    far[i] = first === 1 ? b : c;
    far[i + 1] = first === 1 ? c : a;
    far[i + 2] = first === 1 ? a : b;
  }

  for (const i of triangles) {
    const a = 3 * far[i];
    const b = 3 * far[i + 1];
    const c = 3 * far[i + 2];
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
    const wall = Math.abs(up) < 0.5 * area;

    for (let k = i + 1; k < i + 3; k++) {
      const v = far[k];

      if (kept[v]) continue;
      let other = head[v];

      while (other >= 0 && !(kept[other] && (!wall || bays(other) === bays(v))))
        other = next[other];

      if (other < 0) kept[v] = 1;
      else far[k] = other;
    }
  }
}

/**
 * Moves the triangles that can be seen from there to the front, and says how
 * many indices they are. Not undersides, or what's thinner than THIN.
 */
function seen(
  far: Uint32Array,
  p: Float32Array,
  extra: Uint16Array,
  locked: Uint8Array
) {
  let kept = 0;

  for (let i = 0; i < far.length; i += 3) {
    const a = 3 * far[i];
    const b = 3 * far[i + 1];
    const c = 3 * far[i + 2];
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

    if (!locked[far[i]] && (up < -0.3 * area || area < THIN * long)) continue;

    for (let k = i; k < i + 3; k++) far[kept++] = far[k];
  }

  return kept;
}
