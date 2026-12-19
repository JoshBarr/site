import type { PoolRange } from "../buildings/pool";
import type { BuildingData } from "../buildings/decode";
import type { BufferGeometry, DataTexture } from "three/webgpu";
import { atan, int, ivec2, mix, smoothstep, textureLoad } from "three/tsl";

// Horizontal shadow maps for short-range lights. Each row holds distances
// around one light, in world azimuth. Unlike a camera depth test this also
// sees a wall outside the frame, or a car hidden behind another car.
export const DIRECTIONS = 128;
const RANGE = 36;
const RAD = (Math.PI * 2) / DIRECTIONS;

const cos = Float32Array.from({ length: DIRECTIONS }, (_, i) =>
  Math.cos(i * RAD)
);

const sin = Float32Array.from({ length: DIRECTIONS }, (_, i) =>
  Math.sin(i * RAD)
);

const STEP = 16;
const key = (x: number, z: number) => x + z * 65536;

// Static tiles keep a small spatial index. Only the coordinates survive
// eviction from the geometry pool. The same index serves moving car sides.
export class LightWalls {
  private cells = new Map<number, number[]>();
  private used: number[][] = [];
  private spare: number[][] = [];

  clear() {
    this.cells.clear();

    for (const cell of this.used) {
      cell.length = 0;
      this.spare.push(cell);
    }

    this.used.length = 0;
  }

  add(x: number, z: number, u: number, v: number, bottom: number, top: number) {
    if (top - bottom < 0.45 || (x - u) ** 2 + (z - v) ** 2 < 0.04) return;
    const right = Math.floor(Math.max(x, u) / STEP);
    const end = Math.floor(Math.max(z, v) / STEP);

    for (let j = Math.floor(Math.min(z, v) / STEP); j <= end; j++) {
      for (let i = Math.floor(Math.min(x, u) / STEP); i <= right; i++) {
        const k = key(i, j);
        let cell = this.cells.get(k);

        if (!cell) {
          cell = this.spare.pop() ?? [];
          this.used.push(cell);
          this.cells.set(k, cell);
        }

        cell.push(x, z, u, v, bottom, top);
      }
    }
  }

  vehicle(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    half: number,
    width: number,
    height: number,
    grade: number
  ) {
    // Inset the box from the bumpers. Lights on its ends cannot hit it
    // going forward, and the receiver bias keeps the car itself lit.
    const w = width * 0.46;
    const l = half * 0.95;

    const ax = x + dx * l,
      az = z + dz * l,
      bx = x - dx * l,
      bz = z - dz * l;

    const sx = dz * w,
      sz = -dx * w;

    const front = y + grade * l,
      back = y - grade * l;

    this.add(ax - sx, az - sz, ax + sx, az + sz, front, front + height);
    this.add(bx - sx, bz - sz, bx + sx, bz + sz, back, back + height);
    this.add(
      ax - sx,
      az - sz,
      bx - sx,
      bz - sz,
      Math.min(front, back),
      Math.max(front, back) + height
    );
    this.add(
      ax + sx,
      az + sz,
      bx + sx,
      bz + sz,
      Math.min(front, back),
      Math.max(front, back) + height
    );
  }

  cast(
    depth: Uint8Array,
    offset: number,
    x: number,
    y: number,
    z: number,
    radius: number,
    slope: number,
    down: number,
    forwardX: number,
    forwardZ: number,
    beam: boolean
  ) {
    const right = Math.floor((x + radius) / STEP),
      end = Math.floor((z + radius) / STEP);

    for (let j = Math.floor((z - radius) / STEP); j <= end; j++) {
      for (let i = Math.floor((x - radius) / STEP); i <= right; i++) {
        const walls = this.cells.get(key(i, j));

        if (!walls) continue;

        for (let k = 0; k < walls.length; k += 6) {
          const ax = walls[k] - x,
            az = walls[k + 1] - z,
            bx = walls[k + 2] - x,
            bz = walls[k + 3] - z;

          // Poles have a zero forward vector. Other lights only reach
          // their forward half-plane. Keep a margin for angular filtering.
          const startAlong = ax * forwardX + az * forwardZ;
          const endAlong = bx * forwardX + bz * forwardZ;

          if (startAlong < -0.04 && endAlong < -0.04) continue;

          if (beam) {
            const a = ax * forwardZ - az * forwardX;
            const b = bx * forwardZ - bz * forwardX;
            const spread = 1.6 + Math.max(startAlong, endAlong) * 0.3;

            if ((a > spread && b > spread) || (a < -spread && b < -spread))
              continue;
          }

          const dx = bx - ax,
            dz = bz - az;

          const cross = ax * dz - az * dx;
          const len2 = dx * dx + dz * dz;

          // The emitting pane is on this plane. Ignore its own wall.
          if (
            cross * cross < 0.01 * len2 ||
            cross * cross > radius * radius * len2
          )
            continue;
          const t = Math.max(0, Math.min(1, -(ax * dx + az * dz) / len2));

          if ((ax + t * dx) ** 2 + (az + t * dz) ** 2 > radius * radius)
            continue;

          const bottom = walls[k + 4],
            top = walls[k + 5];

          if (
            y + Math.max(0, slope) * radius < bottom ||
            y + Math.min(0, slope) * radius - down > top
          )
            continue;

          // Walk only the shorter arc subtended by the segment, including
          // the wrap at -pi. Intersect each ray with the wall's plane.
          const a = Math.atan2(az, ax) / RAD,
            b = Math.atan2(bz, bx) / RAD;

          const start = cross > 0 ? a : b;
          let stop = cross > 0 ? b : a;

          if (stop < start) stop += DIRECTIONS;

          for (let s = Math.ceil(start); s <= stop; s++) {
            const dir = s & (DIRECTIONS - 1);
            const dist = cross / (cos[dir] * dz - sin[dir] * dx);

            if (dist > radius || dist <= 0) continue;
            const at = y + slope * dist;

            if (at < bottom || at - Math.min(down, dist * 0.65) > top) continue;
            const bin = offset + dir;
            depth[bin] = Math.min(depth[bin], Math.round(dist * (255 / RANGE)));
          }
        }
      }
    }
  }
}

const cache = new WeakMap<object, LightWalls>();

/** The long horizontal extent of each upright triangle. Keep blank walls
 * as well as lit ones. Paired triangles need only one identical segment. */
export function wallIndex(
  key: BufferGeometry | PoolRange | BuildingData,
  read: () => { position: ArrayLike<number>; index?: ArrayLike<number> }
) {
  const found = cache.get(key);

  if (found) return found;
  const { position, index } = read();
  const walls = new LightWalls();
  const n = index?.length ?? position.length / 3;

  let px = NaN,
    pz = NaN,
    pu = NaN,
    pv = NaN,
    low = NaN,
    high = NaN;

  for (let i = 0; i < n; i += 3) {
    const a = index ? index[i] * 3 : i * 3,
      b = index ? index[i + 1] * 3 : a + 3,
      c = index ? index[i + 2] * 3 : b + 3;

    const x = position[a],
      y = position[a + 1],
      z = position[a + 2];

    const u = position[b],
      v = position[b + 2],
      q = position[c],
      r = position[c + 2];

    const bottom = Math.min(y, position[b + 1], position[c + 1]),
      top = Math.max(y, position[b + 1], position[c + 1]);

    if (top - bottom < 0.45) continue;

    const ab = (x - u) ** 2 + (z - v) ** 2,
      ac = (x - q) ** 2 + (z - r) ** 2,
      bc = (u - q) ** 2 + (v - r) ** 2;

    if (
      ((u - x) * (r - z) - (v - z) * (q - x)) ** 2 >
      0.01 * Math.max(ab, ac, bc)
    )
      continue;

    const l = bc > ab && bc > ac ? b : a,
      h = ab >= ac && ab >= bc ? b : c;

    const ax = position[l],
      az = position[l + 2],
      bx = position[h],
      bz = position[h + 2];

    if (
      low === bottom &&
      high === top &&
      ((px === ax && pz === az && pu === bx && pv === bz) ||
        (px === bx && pz === bz && pu === ax && pv === az))
    )
      continue;
    walls.add(ax, az, bx, bz, bottom, top);
    px = ax;
    pz = az;
    pu = bx;
    pv = bz;
    low = bottom;
    high = top;
  }

  cache.set(key, walls);

  return walls;
}

// Each float holds three consecutive 8-bit distances, overlapping the
// next triple by one. A single texel fetch sees both neighbours even at
// the wrap, and the forward shaders keep their existing texture bindings.
export const WORDS = DIRECTIONS / 2;

export function packShadows(
  depth: Uint8Array,
  data: Float32Array,
  start: number,
  count: number
) {
  for (let id = 1; id <= count; id++) {
    const base = id * DIRECTIONS;

    for (let i = 0; i < DIRECTIONS; i += 2) {
      data[start + id * WORDS + i / 2] =
        depth[base + i] +
        256 * depth[base + i + 1] +
        65536 * depth[base + ((i + 2) % DIRECTIONS)];
    }
  }
}

// Compare first and then interpolate visibility. Interpolating distances
// instead would sweep the end of a beam back and forth at a wall edge.
export function lightVisibility(map: DataTexture, id, d, firstRow: number) {
  const angle = atan(d.z, d.x.add(0.000001))
    .mul(1 / RAD)
    .add(DIRECTIONS)
    .toVar();

  const bin = int(angle).mod(DIRECTIONS);
  const offset = id.mul(WORDS).add(bin.div(2));

  const word = textureLoad(
    map,
    ivec2(offset.div(4).mod(64), offset.div(256).add(firstRow))
  );

  // SAFETY: Dynamic component indexing is legal on a loaded vec4.
  const packed = (word as any).element(offset.mod(4)).toVar();
  const pair = bin.mod(2).equal(0).select(packed, packed.div(256).floor());
  const reach = d.xz.length().toVar();

  const visible = (value) => {
    const blocker = value.mod(256).mul(RANGE / 255);

    return smoothstep(
      0.18,
      reach.mul(0.04).add(0.52),
      reach.sub(blocker)
    ).oneMinus();
  };

  return mix(visible(pair), visible(pair.div(256).floor()), angle.fract());
}
