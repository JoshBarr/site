import type { Carriageway, RoadsFile } from "./roads";

// Highways are mapped as lines with a corner at every point, and with
// lanes that come and go at one. Where a two-way road divides, both ways'
// lines leave the same point at an angle. Built as mapped, the edges and
// markings kink and jump. This lays the lines and the lanes out as a road
// would be: bends eased, a median that opens gradually, and lanes that
// taper over a distance. The mesh, the traffic and the ramps all read the
// result, so they agree.

/** A road divides, or comes back together, over up to this far, m. */
const SPLIT = 50;

/** Ways apart by less than this, m, or leaving wider than this (cosine), go round an island. */
const ISLAND = 12;
const ISLAND_TURN = 0.5;

/** Lanes on a divided road open and close over this far, m. */
const TAPER = 45;

/** A lane that's only there for less than this, m, is all there where it is. */
const SHORT = 3 * TAPER;

/** Changes across a two-way road, and in lane width, are spread this far each way, m. */
const SPREAD = 20;

/** Corners are eased over this far each way, m, moving the line at most this far. */
const EASE = 34;
const EASE_MOST = 0.75;

/** The line is as surveyed at a tunnel or an end, and free this far from it, m. */
const FREE = 30;

/** A lane change this near an OSM join or exit belongs to the junction, m. */
export const AT_JUNCTION = 40;

/** How steeply the road comes up out of a tunnel, at most. */
const RAMP = 0.095;

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(Math.max(t, 0), 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** One end of a divided run: the point both ways share, and the way out of it. */
interface Split {
  i: number;
  step: number;
}

class Alignment {
  /** How much of its own line and lanes the road has, 0 at a split, 1 clear of it. */
  readonly own: Float32Array;
  readonly splits: Split[] = [];

  constructor(
    readonly road: Carriageway,
    private readonly flags: RoadsFile["flags"]
  ) {
    this.own = new Float32Array(road.count).fill(1);

    for (let i = 1; i < road.count - 1; i++) {
      if (this.shared(i - 1) !== this.shared(i))
        this.splits.push({ i, step: this.shared(i) ? -1 : 1 });
    }
  }

  /** From point i to the next, whether the other way's on the same seal. */
  shared(i: number) {
    return (this.road.flags[i] & this.flags.twoWay) !== 0;
  }

  tunnel(i: number) {
    return (this.road.flags[i] & this.flags.tunnel) !== 0;
  }

  /** The segment on the `step` side of point i. */
  private beyond(i: number, step: number) {
    return step > 0 ? i : i - 1;
  }

  /** The points on from a split, in the open, until the road's shared again. */
  *divided({ i, step }: Split) {
    const { count } = this.road;

    for (let k = i; k + step >= 0 && k + step < count; k += step) {
      const segment = this.beyond(k, step);

      if (this.shared(segment) || this.tunnel(segment)) return;
      yield k + step;
    }
  }

  /** How far a split has to open, m. */
  private reach(split: Split) {
    const { s } = this.road;
    let end = split.i;

    for (const k of this.divided(split)) {
      end = k;

      if (Math.abs(s[k] - s[split.i]) > 2 * SPLIT) break;
    }

    return Math.min(SPLIT, Math.abs(s[end] - s[split.i]) / 2);
  }

  /**
   * Both ways leave a split along the middle of the two, and part from
   * there. Returns where that puts the points on from it.
   */
  open(split: Split, other: Alignment, back: Split) {
    const { road, own } = this;
    const reach = Math.min(this.reach(split), other.reach(back));
    const moved: [number, number, number][] = [];

    // Round a small island both ways' lines are best as they are.
    if (reach < ISLAND || this.turn(split, other, back) < ISLAND_TURN)
      return moved;

    for (const k of this.divided(split)) {
      const t = Math.abs(road.s[k] - road.s[split.i]) / reach;

      if (!(t < 1)) break;
      own[k] = Math.min(own[k], smooth(t));
      const [x, z] = other.nearest(back, road.x[k], road.z[k], 2 * reach);
      const w = 1 - smooth(t);

      moved.push([
        k,
        road.x[k] + ((x - road.x[k]) / 2) * w,
        road.z[k] + ((z - road.z[k]) / 2) * w,
      ]);
    }

    own[split.i] = 0;

    return moved;
  }

  /** How alike the ways out of a split are to begin with: a cosine. */
  private turn({ i, step }: Split, { road: b }: Alignment, back: Split) {
    const a = this.road;
    const ax = a.x[i + step] - a.x[i];
    const az = a.z[i + step] - a.z[i];
    const bx = b.x[back.i + back.step] - b.x[back.i];
    const bz = b.z[back.i + back.step] - b.z[back.i];

    return (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1);
  }

  /** The place on the way out of a split nearest to x, z. */
  private nearest(split: Split, x: number, z: number, within: number) {
    const { road } = this;
    let a = split.i;
    let best = Infinity;
    let at: [number, number] = [road.x[a], road.z[a]];

    for (const b of this.divided(split)) {
      const dx = road.x[b] - road.x[a];
      const dz = road.z[b] - road.z[a];

      const t = clamp(
        ((x - road.x[a]) * dx + (z - road.z[a]) * dz) / (dx * dx + dz * dz || 1)
      );

      const px = road.x[a] + dx * t;
      const pz = road.z[a] + dz * t;
      const d = Math.hypot(px - x, pz - z);

      if (d < best) {
        best = d;
        at = [px, pz];
      }

      a = b;

      if (Math.abs(road.s[a] - road.s[split.i]) > within) break;
    }

    return at;
  }

  /** How far each point is from a tunnel or an end of the road, m, up to `most`. */
  private clearance(most: number) {
    const { s, count } = this.road;
    const clear = new Float32Array(count).fill(most);

    const sweep = (from: number, step: number) => {
      let d = 0;

      for (let k = from; k >= 0 && k < count; k += step) {
        const fixed =
          k === from ||
          (k < count - 1 && this.tunnel(k)) ||
          (k > 0 && this.tunnel(k - 1));

        d = fixed ? 0 : d + Math.abs(s[k] - s[k - step]);
        clear[k] = Math.min(clear[k], d);
      }
    };

    sweep(0, 1);
    sweep(count - 1, -1);

    return clear;
  }

  /**
   * Take the corners off the line: each point goes to where the curve that
   * fits its neighbours best passes it. A curve, as a plain average of them
   * would cut inside every real bend.
   */
  ease() {
    const { x, z, s, count } = this.road;
    const clear = this.clearance(FREE);
    const moves = new Float32Array(count);

    for (let i = 1; i < count - 1; i++) {
      if (!clear[i]) continue;
      // Even about the point, so that an end doesn't pull it along.
      const reach = Math.min(EASE, s[i] - s[0], s[count - 1] - s[i]);
      let s0 = 1;
      let s2 = 0;
      let s4 = 0;
      let x0 = 0;
      let x2 = 0;
      let z0 = 0;
      let z2 = 0;

      for (let step = -1; step <= 1; step += 2) {
        for (let k = i + step; k >= 0 && k < count; k += step) {
          const d = (s[k] - s[i]) / reach;
          const d2 = d * d;

          if (d2 >= 1) break;
          const w = (1 - d2) * (1 - d2) * (1 - d2);
          const dx = (x[k] - x[i]) * w;
          const dz = (z[k] - z[i]) * w;
          s0 += w;
          s2 += w * d2;
          s4 += w * d2 * d2;
          x0 += dx;
          x2 += dx * d2;
          z0 += dz;
          z2 += dz * d2;
        }
      }

      const spare = s0 * s4 - s2 * s2;

      if (spare < 1e-6) continue;
      const tx = x[i + 1] - x[i - 1];
      const tz = z[i + 1] - z[i - 1];
      const length = Math.sqrt(tx * tx + tz * tz) || 1;

      // Sideways only: along the road the points are fine where they are.
      const across =
        ((z0 * s4 - z2 * s2) * tx - (x0 * s4 - x2 * s2) * tz) /
        (spare * length);

      moves[i] =
        Math.max(-EASE_MOST, Math.min(EASE_MOST, across)) *
        smooth(clear[i] / FREE);
    }

    // Each point's move is across the line as it was before any of them.
    let bx = x[0];
    let bz = z[0];

    for (let i = 1; i < count - 1; i++) {
      const tx = x[i + 1] - bx;
      const tz = z[i + 1] - bz;
      const length = Math.sqrt(tx * tx + tz * tz) || 1;
      bx = x[i];
      bz = z[i];
      x[i] -= (tz / length) * moves[i];
      z[i] += (tx / length) * moves[i];
    }
  }

  /** Which way's right, at each point. */
  square() {
    const { x, z, rightX, rightZ, count } = this.road;

    for (let i = 0; i < count; i++) {
      const a = Math.max(i - 1, 0);
      const b = Math.min(i + 1, count - 1);
      const tx = x[b] - x[a];
      const tz = z[b] - z[a];
      const length = Math.hypot(tx, tz) || 1;
      rightX[i] = -tz / length;
      rightZ[i] = tx / length;
    }
  }

  /**
   * The mean about each point of what the segments near it say, in the
   * stretch from `first` to `last`, which carries on past its ends.
   */
  private spread(
    first: number,
    last: number,
    clear: Float32Array,
    value: (segment: number) => number,
    put: (i: number, mean: number) => void
  ) {
    const { s } = this.road;
    const changes = (k: number) => k > first && value(k) !== value(k - 1);
    let before = -Infinity;
    let after = first;

    for (let i = first; i <= last; i++) {
      const reach = Math.min(SPREAD, clear[i]);
      const here = Math.min(i, last - 1);

      // The changes either side: `after` is the next one at or past the point.
      while (after < last && (after < i || !changes(after))) {
        if (changes(after)) before = s[after];
        after++;
      }

      const next = after < last ? s[after] : Infinity;

      if (next - s[i] >= reach && s[i] - before >= reach) {
        put(i, value(here));
        continue;
      }

      let sum = 0;
      let from = i;

      // Back from the point, then on from it.
      while (from > first && s[from] > s[i] - reach) {
        const start = Math.max(s[from - 1], s[i] - reach);
        sum += (s[from] - start) * value(from - 1);
        from--;
      }

      sum += Math.max(s[from] - (s[i] - reach), 0) * value(first);
      let to = i;

      while (to < last && s[to] < s[i] + reach) {
        const end = Math.min(s[to + 1], s[i] + reach);
        sum += (end - s[to]) * value(to);
        to++;
      }

      sum += Math.max(s[i] + reach - s[to], 0) * value(last - 1);
      put(i, sum / (2 * reach));
    }
  }

  /** The edges of this way's lanes at each point, and the lanes between them. */
  lanes(junctions: RoadsFile["junction"]) {
    const { road } = this;
    const { s, count, lanes, total, laneWidth, pavedLanes } = road;
    const clear = this.clearance(SPREAD);
    const left = new Float64Array(count);
    const right = new Float64Array(count);

    // A town street's lanes are narrower than the open road's.
    const widths = Float32Array.from(laneWidth);
    this.spread(
      0,
      count - 1,
      clear,
      (k) => widths[k],
      (i, mean) => (laneWidth[i] = mean)
    );

    for (let i = 1; i < count - 1; i++) {
      const delta = lanes[i] - lanes[i - 1];

      if (!delta && this.shared(i - 1) === this.shared(i)) continue;
      const kind = delta < 0 ? junctions.leaves : junctions.joins;

      road.leftTaper[i] = Number(
        road.junctions.some(
          (j) => Math.abs(j.s - s[i]) < AT_JUNCTION && (j.kind & kind) !== 0
        )
      );
    }

    this.taper(this.outside());

    for (let i = 0; i < count; i++) {
      left[i] = -pavedLanes[i] / 2;
      right[i] = pavedLanes[i] / 2;
    }

    for (let first = 0; first < count - 1; first++) {
      if (!this.shared(first)) continue;
      let last = first + 1;

      while (last < count - 1 && this.shared(last)) last++;

      this.spread(
        first,
        last,
        clear,
        (k) => -total[k] / 2,
        (i, mean) => (left[i] = mean)
      );
      this.spread(
        first,
        last,
        clear,
        (k) => lanes[k] - total[k] / 2,
        (i, mean) => (right[i] = mean)
      );
      first = last;
    }

    for (const split of this.splits) {
      const { i } = split;

      for (const k of this.divided(split)) {
        if (this.own[k] >= 1) break;
        left[k] = mix(left[i], left[k], this.own[k]);
        right[k] = mix(right[i], right[k], this.own[k]);
        road.leftTaper[k] = road.leftTaper[i];
      }
    }

    for (let i = 0; i < count; i++) {
      road.kerb[i] = left[i] * laneWidth[i];
      pavedLanes[i] = right[i] - left[i];

      // Rounding shouldn't read as a taper.
      if (Math.abs(pavedLanes[i] - lanes[i]) < 1e-3) pavedLanes[i] = lanes[i];
    }
  }

  /**
   * The changes whose taper is on the narrower side, the lane full width
   * where it's mapped: a ramp's lane carries on past where it leaves, or was
   * there before it joined, and one that's short has no room to taper in. A
   * lane that comes and goes does both on the one side.
   */
  private outside() {
    const { s, count, lanes, leftTaper } = this.road;
    const outside = Uint8Array.from(leftTaper);
    let last = 0;

    for (let i = 1; i < count - 1; i++) {
      const change = lanes[i] !== lanes[i - 1];

      if (!change && this.shared(i) === this.shared(i - 1)) continue;

      const came =
        last && !this.shared(last - 1) && lanes[last] > lanes[last - 1];

      if (
        came &&
        !this.shared(i - 1) &&
        !this.shared(i) &&
        lanes[i] < lanes[i - 1]
      ) {
        leftTaper[last] = leftTaper[i] = leftTaper[last] | leftTaper[i];

        if (s[i] - s[last] < SHORT) outside[last] = outside[i] = 1;
      }

      last = i;
    }

    return outside;
  }

  /**
   * On the wider side of a change, or the narrower where it's `outside`, the
   * lane at the edge opens or closes. A stretch too short for that carries on
   * into the next.
   */
  private taper(outside: Uint8Array) {
    const { s, count, lanes, pavedLanes, leftTaper } = this.road;
    const kerbside = Uint8Array.from(leftTaper);

    for (let i = 0; i < count; i++) {
      const before = i > 0 && !this.shared(i) && !this.shared(i - 1);
      const edge = outside[i] ? Math.max : Math.min;
      pavedLanes[i] = before ? edge(lanes[i], lanes[i - 1]) : lanes[i];
    }

    for (let i = 1; i < count - 1; i++) {
      if (!outside[i] || lanes[i] === lanes[i - 1]) continue;
      const step = lanes[i] < lanes[i - 1] ? 1 : -1;

      for (const k of this.divided({ i, step })) {
        const open = pavedLanes[i] - Math.abs(s[k] - s[i]) / TAPER;

        if (open <= pavedLanes[k]) break;
        pavedLanes[k] = open;
        leftTaper[k] = kerbside[i];
      }
    }

    for (const step of [1, -1]) {
      let change = 0;

      for (
        let k = step > 0 ? 1 : count - 2;
        k > 0 && k < count - 1;
        k += step
      ) {
        if (this.shared(k) !== this.shared(k - 1) || lanes[k] !== lanes[k - 1])
          change = k;

        const from = k - step;

        if (this.shared(step > 0 ? from : k)) {
          // Both kerbs move together here (see `lanes`).
          if (change && Math.abs(s[k] - s[change]) < SPREAD)
            leftTaper[k] = kerbside[change];
          continue;
        }

        const open = pavedLanes[from] + Math.abs(s[k] - s[from]) / TAPER;

        if (open >= pavedLanes[k]) continue;
        pavedLanes[k] = open;
        leftTaper[k] = kerbside[change];
      }
    }
  }

  /** The bare DEM often drops away at a tunnel's mouth. Come up from its floor. */
  approach() {
    const { y, s, count } = this.road;

    for (let i = 1; i < count - 1; i++) {
      if (this.tunnel(i - 1) === this.tunnel(i)) continue;
      const step = this.tunnel(i) ? -1 : 1;

      for (let k = i + step; k >= 0 && k < count; k += step) {
        const d = Math.abs(s[k] - s[i]);

        if (d > TAPER || this.tunnel(k)) break;
        y[k] = Math.max(y[k], y[i] - d * RAMP);
      }
    }
  }
}

/** Lay out every road's line and lanes, in place. */
export function alignRoads(
  roads: Carriageway[],
  { flags, junction }: Pick<RoadsFile, "flags" | "junction">
) {
  const lines = roads.map((road) => new Alignment(road, flags));
  const ends = new Map<string, [Alignment, Split]>();
  const pairs: [[Alignment, Split], [Alignment, Split]][] = [];

  for (const line of lines) {
    for (const split of line.splits) {
      const key = line.road.x[split.i] + "," + line.road.z[split.i];
      const other = ends.get(key);

      if (other) pairs.push([other, [line, split]]);
      else ends.set(key, [line, split]);
    }
  }

  // Work both ways out from the lines as mapped before moving either.
  const moved = pairs.flatMap(([[a, i], [b, j]]) => [
    { road: a.road, points: a.open(i, b, j) },
    { road: b.road, points: b.open(j, a, i) },
  ]);

  for (const { road, points } of moved) {
    for (const [k, x, z] of points) {
      road.x[k] = x;
      road.z[k] = z;
    }
  }

  // The shared points each way from a split, which see both ways' lines.
  const twins = pairs.flatMap(([[a, i], [b, j]]) => {
    const points: [Carriageway, number, Carriageway, number][] = [];

    for (
      let p = i.i, q = j.i;
      a.road.x[p] === b.road.x[q] &&
      a.road.z[p] === b.road.z[q] &&
      Math.abs(a.road.s[p] - a.road.s[i.i]) < 2 * EASE;
      p -= i.step, q -= j.step
    )
      points.push([a.road, p, b.road, q]);

    return points;
  });

  for (const line of lines) line.ease();

  for (const [a, p, b, q] of twins) {
    a.x[p] = b.x[q] = (a.x[p] + b.x[q]) / 2;
    a.z[p] = b.z[q] = (a.z[p] + b.z[q]) / 2;
  }

  for (const line of lines) line.square();

  for (const [a, p, b, q] of twins) {
    const x = a.rightX[p] - b.rightX[q];
    const z = a.rightZ[p] - b.rightZ[q];
    const length = Math.hypot(x, z) || 1;
    a.rightX[p] = x / length;
    a.rightZ[p] = z / length;
    b.rightX[q] = -x / length;
    b.rightZ[q] = -z / length;
  }

  for (const line of lines) {
    line.approach();
    line.lanes(junction);
  }
}
