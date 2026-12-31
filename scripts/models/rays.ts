// Rays through triangles, for what can be seen of a building from where: a box
// round every few triangles, boxes round those, and so on down from the one
// round them all.

/** Triangles to a box at the bottom. */
const FEW = 4;

/** Places along a box's longest side that it might be split at. */
const SPLITS = 12;

/** A ray starts this far along, m, so as not to meet what it starts on. */
const START = 0.0005;

type Vec = readonly [number, number, number];

export class Rays {
  /** Six numbers a box: the least of it, then the most. */
  private readonly boxes: Float64Array;
  /** By box: its first triangle in `order`, or its second half's box. */
  private readonly next: Uint32Array;
  /** By box: how many triangles, or none if it's of two more. */
  private readonly few: Uint8Array;
  private readonly order: Uint32Array;
  private readonly stack = new Uint32Array(128);

  /** How far along the last ray that met something did. */
  distance = 0;

  /** `corners` has nine numbers a triangle. */
  constructor(private readonly corners: Float32Array) {
    const count = corners.length / 9;
    this.order = Uint32Array.from({ length: count }, (_, i) => i);
    this.boxes = new Float64Array(12 * Math.max(count, 1));
    this.next = new Uint32Array(2 * Math.max(count, 1));
    this.few = new Uint8Array(2 * Math.max(count, 1));

    if (count) this.build(count);
  }

  private build(count: number) {
    const { corners, order, boxes, next, few } = this;
    const middle = new Float64Array(3 * count);

    for (let t = 0; t < count; t++)
      for (let k = 0; k < 3; k++)
        middle[3 * t + k] =
          (corners[9 * t + k] +
            corners[9 * t + 3 + k] +
            corners[9 * t + 6 + k]) /
          3;

    let used = 0;

    const split = (from: number, to: number) => {
      const box = used++;
      const low = [Infinity, Infinity, Infinity];
      const high = [-Infinity, -Infinity, -Infinity];
      const least = [Infinity, Infinity, Infinity];
      const most = [-Infinity, -Infinity, -Infinity];

      for (let i = from; i < to; i++)
        for (let k = 0; k < 3; k++) {
          const t = order[i];

          for (let c = k; c < 9; c += 3) {
            const v = corners[9 * t + c];
            low[k] = Math.min(low[k], v);
            high[k] = Math.max(high[k], v);
          }

          least[k] = Math.min(least[k], middle[3 * t + k]);
          most[k] = Math.max(most[k], middle[3 * t + k]);
        }

      boxes.set(low, 6 * box);
      boxes.set(high, 6 * box + 3);
      const wide = most.map((v, k) => v - least[k]);
      const axis = wide.indexOf(Math.max(...wide));

      if (to - from <= FEW || !(wide[axis] > 0)) {
        // With all their middles in one place there's nothing to split them
        // by, but 255 is the most a box can say it has.
        if (to - from <= 255) {
          next[box] = from;
          few[box] = to - from;

          return;
        }
      }

      const at = (i: number) => middle[3 * order[i] + axis];
      const where = this.best(from, to, least[axis], wide[axis], at);
      let half = from;

      for (let i = from; i < to; i++)
        if (at(i) < where) {
          [order[i], order[half]] = [order[half], order[i]];
          half++;
        }

      if (half === from || half === to) half = (from + to) >> 1;
      split(from, half);
      next[box] = used;
      split(half, to);
    };

    split(0, count);
  }

  /** Where to split a box so rays go through the least, by how big halves are. */
  private best(
    from: number,
    to: number,
    least: number,
    wide: number,
    at: (i: number) => number
  ) {
    const { corners, order } = this;
    const counts = new Uint32Array(SPLITS);

    const sides = Array.from({ length: SPLITS }, () => [
      Infinity,
      Infinity,
      Infinity,
      -Infinity,
      -Infinity,
      -Infinity,
    ]);

    for (let i = from; i < to; i++) {
      const s = Math.min(
        SPLITS - 1,
        Math.floor(((at(i) - least) / wide) * SPLITS)
      );

      counts[s]++;

      for (let c = 0; c < 9; c++) {
        const v = corners[9 * order[i] + c];
        const k = c % 3;

        if (v < sides[s][k]) sides[s][k] = v;

        if (v > sides[s][k + 3]) sides[s][k + 3] = v;
      }
    }

    const costs = (reverse: boolean) => {
      const low = [Infinity, Infinity, Infinity];
      const high = [-Infinity, -Infinity, -Infinity];
      const found = new Float64Array(SPLITS);
      let sum = 0;

      for (let i = 0; i < SPLITS; i++) {
        const s = reverse ? SPLITS - 1 - i : i;
        sum += counts[s];

        for (let k = 0; k < 3; k++) {
          low[k] = Math.min(low[k], sides[s][k]);
          high[k] = Math.max(high[k], sides[s][k + 3]);
        }

        const [x, y, z] = high.map((v, k) => Math.max(0, v - low[k]));
        found[s] = sum ? sum * (x * y + y * z + z * x) : 0;
      }

      return found;
    };

    const [before, after] = [costs(false), costs(true)];
    let cheapest = Infinity;
    let split = SPLITS >> 1;

    for (let s = 1; s < SPLITS; s++) {
      const cost = before[s - 1] + after[s];

      if (cost < cheapest) {
        cheapest = cost;
        split = s;
      }
    }

    return least + (wide * split) / SPLITS;
  }

  /**
   * The first triangle that a ray from `p` along `d` meets within `far` m, or
   * -1: any at all, not the first, if that's all that's asked.
   */
  first([px, py, pz]: Vec, [dx, dy, dz]: Vec, far = Infinity, any = false) {
    const { corners, order, boxes, next, few, stack } = this;
    let found = -1;
    let best = far;

    if (!order.length) return found;
    const [ix, iy, iz] = [1 / dx, 1 / dy, 1 / dz];
    let top = 0;
    stack[top++] = 0;

    while (top) {
      const box = stack[--top];
      const b = 6 * box;
      const x0 = (boxes[b] - px) * ix;
      const x1 = (boxes[b + 3] - px) * ix;
      const y0 = (boxes[b + 1] - py) * iy;
      const y1 = (boxes[b + 4] - py) * iy;
      const z0 = (boxes[b + 2] - pz) * iz;
      const z1 = (boxes[b + 5] - pz) * iz;

      // A ray along a box's side makes these not a number, which it's in.
      const enter = Math.max(
        x0 < x1 ? x0 : x1,
        y0 < y1 ? y0 : y1,
        z0 < z1 ? z0 : z1,
        0
      );

      const leave = Math.min(
        x0 < x1 ? x1 : x0,
        y0 < y1 ? y1 : y0,
        z0 < z1 ? z1 : z0,
        best
      );

      if (enter > leave + 1e-6) continue;
      const count = few[box];

      if (!count) {
        stack[top++] = next[box];
        stack[top++] = box + 1;
        continue;
      }

      for (let i = next[box]; i < next[box] + count; i++) {
        const t = 9 * order[i];
        const ax = corners[t];
        const ay = corners[t + 1];
        const az = corners[t + 2];
        const ux = corners[t + 3] - ax;
        const uy = corners[t + 4] - ay;
        const uz = corners[t + 5] - az;
        const vx = corners[t + 6] - ax;
        const vy = corners[t + 7] - ay;
        const vz = corners[t + 8] - az;
        const hx = dy * vz - dz * vy;
        const hy = dz * vx - dx * vz;
        const hz = dx * vy - dy * vx;
        const size = ux * hx + uy * hy + uz * hz;

        if (Math.abs(size) < 1e-12) continue;
        const sx = px - ax;
        const sy = py - ay;
        const sz = pz - az;
        const u = (sx * hx + sy * hy + sz * hz) / size;

        if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy;
        const qy = sz * ux - sx * uz;
        const qz = sx * uy - sy * ux;
        const v = (dx * qx + dy * qy + dz * qz) / size;

        if (v < 0 || u + v > 1) continue;
        const along = (vx * qx + vy * qy + vz * qz) / size;

        if (along <= START || along >= best) continue;
        best = along;
        found = order[i];
        this.distance = along;

        if (any) return found;
      }
    }

    return found;
  }
}
