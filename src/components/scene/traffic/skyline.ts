import { VERTICAL_SCALE } from "../terrain/scale";
import type { TileCache } from "../terrain/TileCache";

// A small cylindrical depth profile for the reflection probe. A column
// records the elevation of the skyline as rise/run, so a wall and a hill
// on the same bearing can be compared without projecting into six faces.
export const COLUMNS = 256;
const toColumn = COLUMNS / (2 * Math.PI);
const column = (x: number, z: number) => Math.atan2(x, -z) * toColumn;

/** The way each column faces, east and south. */
const east = Float64Array.from({ length: COLUMNS }, (_, i) =>
  Math.sin(i / toColumn)
);

const south = Float64Array.from(
  { length: COLUMNS },
  (_, i) => -Math.cos(i / toColumn)
);

/**
 * Indices gone through between stops: 32 triangles. One of a wall the
 * probe's beside can cross half the columns.
 */
const TRIANGLES = 3 * 32;

export class Skyline {
  top = new Float32Array(COLUMNS);
  shade = new Float32Array(COLUMNS);
  x = 0;
  y = 0;
  z = 0;

  /**
   * Works out the skyline around x, y, z, stopping at each yield so it can
   * be spread over frames: the ground a few bearings at a time, then each
   * tile of buildings, then the trees. All at once it was 3 ms of one frame
   * in every fifteen, four times that on a phone.
   */
  *sample(
    x: number,
    y: number,
    z: number,
    terrain: Pick<TileCache, "heightAt">
  ): Generator<void> {
    this.x = x;
    this.y = y;
    this.z = z;
    this.top.fill(0);
    this.shade.fill(0.14);

    // Distant ridges change slowly with azimuth. Interpolate between
    // bearings, using logarithmic steps out across the harbour.
    for (let i = 0; i < COLUMNS; i += 4) {
      const dx = east[i],
        dz = south[i];

      let slope = 0;

      for (let r = 10; r < 6500; r *= 1.55) {
        const h = terrain.heightAt(x + r * dx, z + r * dz);

        if (h !== undefined)
          slope = Math.max(slope, (h * VERTICAL_SCALE - y) / r);
      }

      this.top[i] = slope;

      if (i % 32 === 28) yield;
    }

    for (let i = 0; i < COLUMNS; i += 4) {
      const delta = (this.top[(i + 4) % COLUMNS] - this.top[i]) / 4;

      for (let j = 1; j < 4; j++) this.top[i + j] = this.top[i] + delta * j;
    }

    if (surroundings.buildings) yield* surroundings.buildings(this);
    surroundings.trees?.(this);
  }

  tree(x: number, top: number, z: number, radius: number) {
    const dx = x - this.x,
      dz = z - this.z;

    const distance = Math.sqrt(dx * dx + dz * dz);

    if (distance > 140 || distance < 1 || top <= this.y || radius <= 0) return;
    const middle = column(dx, dz);
    const half = Math.atan(radius / distance) * toColumn;

    for (let i = Math.ceil(middle - half); i <= middle + half; i++) {
      const k = (i + COLUMNS) % COLUMNS;
      const crown = Math.sqrt(Math.max(0, 1 - ((i - middle) / half) ** 2));
      const slope = (top - this.y - radius * (1 - crown)) / distance;

      if (slope > this.top[k]) {
        this.top[k] = slope;
        this.shade[k] = 0.018 + 0.026 * crown;
      }
    }
  }

  // Project the upper edges of the actual walls. The same local indices
  // address a standalone mesh or a slice of a pooled vertex buffer. A city
  // block's tile is 2.5 ms of them, so it stops every so often.
  *buildings(
    p: ArrayLike<number>,
    indices: ArrayLike<number>
  ): Generator<void> {
    for (let i = 0; i < indices.length; i += 3) {
      if (i % TRIANGLES === 0 && i) yield;

      const a = indices[i] * 3,
        b = indices[i + 1] * 3,
        c = indices[i + 2] * 3;

      if (Math.abs(p[a] - this.x) > 260 || Math.abs(p[a + 2] - this.z) > 260)
        continue;

      // A wall triangle has a vertical edge and two vertices at the
      // eaves. Its footing can be above the probe on a hillside.
      if (p[a] === p[b] && p[a + 2] === p[b + 2])
        this.edge(p, p[a + 1] > p[b + 1] ? a : b, c);
      else if (p[b] === p[c] && p[b + 2] === p[c + 2])
        this.edge(p, p[b + 1] > p[c + 1] ? b : c, a);
      else if (p[c] === p[a] && p[c + 2] === p[a + 2])
        this.edge(p, p[c + 1] > p[a + 1] ? c : a, b);
    }
  }

  private edge(p: ArrayLike<number>, a: number, b: number) {
    const ay = p[a + 1] - this.y,
      by = p[b + 1] - this.y;

    if (ay <= 0 || by <= 0) return;

    const ax = p[a] - this.x,
      az = p[a + 2] - this.z,
      bx = p[b] - this.x,
      bz = p[b + 2] - this.z;

    const start = column(ax, az);
    let span = column(bx, bz) - start;

    if (span > COLUMNS / 2) span -= COLUMNS;

    if (span < -COLUMNS / 2) span += COLUMNS;

    if (Math.abs(span) < 0.001) return;

    const lo = Math.ceil(Math.min(start, start + span)),
      hi = Math.max(start, start + span);

    const dx = bx - ax,
      dz = bz - az;

    const tone = 0.065 + (0.25 * dx * dx) / (dx * dx + dz * dz);

    for (let i = lo; i <= hi; i++) {
      const k = (i + COLUMNS) % COLUMNS;

      // Intersect the horizontal viewing ray with this wall segment.
      const u = east[k],
        v = south[k];

      const t = (az * u - ax * v) / (dx * v - dz * u);
      const distance = (ax + t * dx) * u + (az + t * dz) * v;

      if (distance < 1) continue;
      const slope = (ay + (by - ay) * t) / distance;

      if (slope > this.top[k]) {
        this.top[k] = slope;
        this.shade[k] = tone;
      }
    }
  }
}

// Mounted layers lend their already resident geometry to the probe. No
// extra tile requests or retained copies, including on the WebGL fallback.
interface Surroundings {
  /** Yields after each tile, for the frame to stop at. */
  buildings?: (probe: Skyline) => Iterable<void>;
  trees?: (probe: Skyline) => void;
}

export const surroundings: Surroundings = {};
