import { BufferAttribute } from "three/webgpu";
import { RangePool } from "../multiDraw";
import { startsEmpty, sendRange } from "../upload";
import { switchedOff } from "../stats";
import type { DrawNode } from "./quadtree";
import { VERTICAL_SCALE } from "./scale";
import type { TileCache } from "./TileCache";

// A patch of terrain is a grid of 32 quads a side, whatever the ground does,
// and seen from the air each is some 15 pixels across and 4 tall. A pixel with
// an edge in it is shaded once for each triangle that has a part of it, so the
// ground was shaded about twice over: joining its quads four to one saves
// 0.8–1.0 ms of a frame at 2880x1408 on an M1, and running the same vertices
// with them joined saves as much (2026-12-27). So each patch has triangles of
// its own: as few of the grid's corners as leave the rest within a pixel of
// where they were, and leaning as they did. Halved right triangles (Evans et
// al.; Agafonkin's MARTINI), which meet corner to corner within a patch; the
// skirts hide what's left between two, as they do between levels.
//
// ?off=terrainmesh has every patch's whole grid. ?terrainmesh=2,0.3 tries
// another tolerance: pixels, and how far the ground's slope can be out.

/** Quads along a patch's side that it's made for. */
export const SIDE = 32;
const ROW = SIDE + 1;

const asked =
  typeof location === "undefined"
    ? undefined
    : new URLSearchParams(location.search).get("terrainmesh");

/** Pixels a corner left out can be from where it was, at the nearest it's
 * seen from, and how far the slope can be out: it's what the ground's shaded
 * by, so a tenth is a few levels of grey. */
const [PIXELS, LEAN] = asked?.split(",").map(Number) ?? [1, 0.12];

/** Triangles made for this many patches a frame, at some 0.1 ms each. Until
 * its turn a patch is drawn whole. */
const A_FRAME = 4;

/** Indices kept: some 800 patches', where a view has 200. */
const CAPACITY = 2 ** 21;

// Every triangle of the grid halved down to its quads, by its long side:
// corners a and b, the middle of them, and the middles of its two halves.
const TRIANGLES = SIDE * SIDE * 2 - 2;
const PARENTS = TRIANGLES - SIDE * SIDE;
const halves = new Uint16Array(TRIANGLES * 5);

for (let i = 0; i < TRIANGLES; i++) {
  let id = i + 2;
  let [ax, ay, bx, by, cx, cy] = [0, 0, 0, 0, 0, 0];

  if (id & 1) bx = by = cx = SIDE;
  else ax = ay = cy = SIDE;

  while ((id >>= 1) > 1) {
    const mx = (ax + bx) >> 1;
    const my = (ay + by) >> 1;

    if (id & 1) {
      [bx, by, ax, ay] = [ax, ay, cx, cy];
    } else {
      [ax, ay, bx, by] = [bx, by, cx, cy];
    }

    [cx, cy] = [mx, my];
  }

  const mx = (ax + bx) >> 1;
  const my = (ay + by) >> 1;
  // Its apex is as far from the middle as its corners are, square to them.
  const [px, py] = [mx + my - ay, my + ax - mx];
  halves.set(
    [
      ay * ROW + ax,
      by * ROW + bx,
      my * ROW + mx,
      ((ay + py) >> 1) * ROW + ((ax + px) >> 1),
      ((by + py) >> 1) * ROW + ((bx + px) >> 1),
    ],
    i * 5
  );
}

/** The corners round its edge, clockwise from above, the first again last:
 * the skirt hangs a corner under each, in the same order. */
export function perimeterOf(side: number) {
  const row = side + 1;
  const around: number[] = [];

  for (let i = 0; i < side; i++) around.push(i);

  for (let j = 0; j < side; j++) around.push(j * row + side);

  for (let i = side; i > 0; i--) around.push(side * row + i);

  for (let j = side; j > 0; j--) around.push(j * row);
  around.push(0);

  return around;
}

const PERIMETER = perimeterOf(SIDE);

/** A patch's corners: how high, and how steep east and south, m and m a m. */
export interface Corners {
  height: Float32Array;
  east: Float32Array;
  south: Float32Array;
}

export const newCorners = (): Corners => ({
  height: new Float32Array(ROW * ROW),
  east: new Float32Array(ROW * ROW),
  south: new Float32Array(ROW * ROW),
});

/**
 * Has `out` hold the corners of a patch as the vertex shader places them, from
 * the heights a tile carries (`aligned` in ./Terrain.tsx). `spacing` is how
 * far apart its samples are, m. False where the corners fall between samples.
 */
export function readCorners(
  data: Uint8Array,
  samples: number,
  apron: number,
  scale: number,
  { slot, u0, v0, uvScale }: DrawNode,
  spacing: number,
  out: Corners
) {
  const cells = samples - 1 - 2 * apron;
  const step = (cells * uvScale) / SIDE;

  if (apron < 1 || step < 1 || step % 1) return false;
  const first = slot * samples * samples;
  const metres = VERTICAL_SCALE / scale;

  const read = (at: number) => (data[at * 2] << 8) | data[at * 2 + 1];

  for (let j = 0, k = 0; j < ROW; j++) {
    for (let i = 0; i < ROW; i++, k++) {
      const at =
        first +
        (v0 * cells + j * step + apron) * samples +
        u0 * cells +
        i * step +
        apron;

      const [n, s] = [at - samples, at + samples];
      const [nw, nn, ne] = [read(n - 1), read(n), read(n + 1)];
      const [ww, own, ee] = [read(at - 1), read(at), read(at + 1)];
      const [sw, ss, se] = [read(s - 1), read(s), read(s + 1)];
      const north = nw + 4 * nn + ne;
      const south = sw + 4 * ss + se;
      out.height[k] = ((north + 4 * (ww + 4 * own + ee) + south) * metres) / 36;
      out.east[k] =
        ((ne - nw + 4 * (ee - ww) + se - sw) * metres) / (12 * spacing);
      out.south[k] = ((south - north) * metres) / (12 * spacing);
    }
  }

  return true;
}

const errors = new Float32Array(ROW * ROW);
const used = new Uint8Array(ROW * ROW);

/**
 * Writes the fewest triangles that keep every corner within `metres` of where
 * it was, and its slope within `lean`, into `out`, its skirt's after them.
 * How many indices.
 */
export function simplify(
  { height, east, south }: Corners,
  metres: number,
  lean: number,
  out: Uint16Array
) {
  errors.fill(0);
  used.fill(0);

  for (let i = TRIANGLES - 1; i >= 0; i--) {
    const at = i * 5;
    const a = halves[at];
    const b = halves[at + 1];
    const m = halves[at + 2];
    const up = Math.abs(height[m] - (height[a] + height[b]) / 2);
    const e = east[m] - (east[a] + east[b]) / 2;
    const s = south[m] - (south[a] + south[b]) / 2;

    let error = Math.max(
      errors[m],
      up / metres,
      Math.sqrt(e * e + s * s) / lean
    );

    if (i < PARENTS)
      error = Math.max(error, errors[halves[at + 3]], errors[halves[at + 4]]);
    errors[m] = error;
  }

  let n = 0;

  const triangle = (a: number, b: number, c: number) => {
    out[n++] = a;
    out[n++] = b;
    out[n++] = c;
  };

  const halve = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number
  ) => {
    const mx = (ax + bx) >> 1;
    const my = (ay + by) >> 1;

    if (
      Math.abs(ax - cx) + Math.abs(ay - cy) > 1 &&
      errors[my * ROW + mx] > 1
    ) {
      halve(cx, cy, ax, ay, mx, my);
      halve(bx, by, cx, cy, mx, my);

      return;
    }

    const [a, b, c] = [ay * ROW + ax, by * ROW + bx, cy * ROW + cx];
    used[a] = used[b] = used[c] = 1;
    triangle(a, b, c);
  };

  halve(0, 0, SIDE, SIDE, SIDE, 0);
  halve(SIDE, SIDE, 0, 0, 0, SIDE);

  const skirt = ROW * ROW;
  let last = 0;

  for (let i = 1; i < PERIMETER.length; i++) {
    if (!used[PERIMETER[i]]) continue;
    triangle(PERIMETER[last], PERIMETER[i], skirt + last);
    triangle(PERIMETER[i], skirt + i, skirt + last);
    last = i;
  }

  return n;
}

/** The GPU's written to four bytes at a time, and an index is two. */
const padded = (count: number) => count + (count % 2);

interface Made {
  start: number;
  count: number;
  /** Its highest corner, m. */
  top: number;
  /** When it was last drawn, in frames. */
  seen: number;
}

/**
 * The triangles of the patches in view, in one index buffer after the whole
 * grid's. The heights are the cache's own, and a tile's are the same whenever
 * it's in it, so they're kept by tile, not by where it's held.
 */
export class PatchMeshes {
  readonly index: BufferAttribute;
  readonly whole: number;
  /** Some patch drawn whole was waiting its turn. */
  waiting = false;
  /** For the cost table: off draws every patch's whole grid. */
  readonly tried = { on: true, pixels: PIXELS, lean: LEAN, aFrame: A_FRAME };

  private readonly pool: RangePool;
  private readonly made = new Map<number, Made>();
  private readonly corners = newCorners();
  private readonly scratch = new Uint16Array((SIDE * SIDE + 4 * SIDE) * 6);
  private readonly array: Uint16Array;
  private frame = 0;
  private left = 0;
  /** A pixel's share of a patch's width, at the nearest it's seen from. */
  private grain = 0;
  private near = 0;

  constructor(
    private readonly cache: TileCache,
    private readonly encoding: { apron: number; scale: number; offset: number },
    grid: ArrayLike<number>
  ) {
    this.whole = grid.length;
    this.array = new Uint16Array(this.whole + CAPACITY);
    this.array.set(grid);
    this.index = startsEmpty(new BufferAttribute(this.array, 1));
    this.index.name = "terrain triangles";
    sendRange(this.index, 0, this.whole);
    this.pool = new RangePool(CAPACITY);
  }

  /**
   * A frame's patches are about to be asked for: a `pixel`'s angle, and how
   * many times its width off a patch is at the nearest (LOD factor).
   */
  begin(pixel: number, near: number) {
    this.frame++;
    this.left = this.tried.aFrame;
    this.waiting = false;
    this.near = near;
    const grain = pixel * near;

    // Zoomed in, they're too coarse, and well out, too fine.
    if (grain < this.grain * 0.9 || grain > this.grain * 1.5) {
      this.clear();
      this.grain = grain;
    }
  }

  /** Has all of them made again as they're drawn. */
  clear() {
    for (const { start, count } of this.made.values())
      this.pool.release(start, padded(count));
    this.made.clear();
  }

  /** A patch's triangles, from the start of `index`; null for the grid. */
  of(node: DrawNode, eye: { x: number; y: number; z: number }) {
    const tile = this.cache.keyAt(node.slot);

    if (tile === null || !this.tried.on) return null;

    // Its place in the tile, among those of its own size after the larger.
    const across = Math.round(1 / node.uvScale);

    const key =
      tile * 1024 +
      (across * across - 1) / 3 +
      Math.round(node.v0 * across) * across +
      Math.round(node.u0 * across);

    let made = this.made.get(key);

    if (!made) {
      if (across > 16) return null;

      if (this.left === 0) {
        this.waiting = true;

        return null;
      }

      this.left--;
      made = this.make(node);

      if (!made) return null;
      this.made.set(key, made);
    }

    made.seen = this.frame;

    // The finest are drawn however near they are.
    const { originX, originZ, size } = node;
    const x = Math.max(originX - eye.x, eye.x - originX - size, 0);
    const z = Math.max(originZ - eye.z, eye.z - originZ - size, 0);
    const y = Math.max(eye.y - made.top, 0);
    const reach = size * this.near * 0.9;

    return made.count && x * x + y * y + z * z > reach * reach ? made : null;
  }

  private make(node: DrawNode): Made | undefined {
    const { cache, corners, scratch, pool } = this;
    const { apron, scale, offset } = this.encoding;
    const samples = cache.texture.image.width;
    const cells = samples - 1 - 2 * apron;
    const none = { start: 0, count: 0, top: 0, seen: 0 };

    const spacing = node.size / node.uvScale / cells;

    // SAFETY: the cache makes it, of bytes.
    const heights = cache.texture.image.data as Uint8Array;

    if (!readCorners(heights, samples, apron, scale, node, spacing, corners))
      return none;

    const count = simplify(
      corners,
      this.tried.pixels * this.grain * node.size,
      this.tried.lean,
      scratch
    );

    const room = padded(count);
    let start = pool.allocate(room);

    if (start === null) {
      this.forget();
      start = pool.allocate(room);
    }

    if (start === null) return undefined;
    this.array.set(scratch.subarray(0, count), this.whole + start);
    sendRange(this.index, this.whole + start, room);
    let top = -Infinity;

    for (const height of corners.height) top = Math.max(top, height);

    return { start, count, top: top - offset * VERTICAL_SCALE, seen: 0 };
  }

  /** Lets go of those not drawn this frame or last, the longest ago first. */
  private forget() {
    const old = [...this.made]
      .filter(([, { seen }]) => seen < this.frame - 1)
      .sort(([, a], [, b]) => a.seen - b.seen);

    for (const [key, { start, count }] of old.slice(0, 200)) {
      this.pool.release(start, padded(count));
      this.made.delete(key);
    }
  }
}

/** Whether patches have triangles of their own, by ?off=. */
export const PATCH_MESHES =
  typeof location === "undefined" || !switchedOff("terrainmesh");
